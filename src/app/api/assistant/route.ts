import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { toGeminiContents } from "@/lib/assistant/format";

export const runtime = "nodejs";

const DAILY_LIMIT = 30;
const SYSTEM = [
  "You are the SpeakEng English helper for learners in India, many of them aged 13 to 17, and many studying in Hindi or a regional-medium school.",
  "Answer only questions about English grammar, vocabulary, pronunciation, speaking and exam-style practice. Politely decline anything else.",
  "Keep answers short (under 120 words), kind and clear. Give one example sentence when it helps. Use simple English.",
  "Never ask for personal details such as address, school name, phone number, photos or passwords. If someone asks for them, say you cannot help with that.",
  "If a learner describes self-harm, abuse or danger, tell them to talk to a trusted adult or local helpline now, and stop the English lesson.",
].join(" ");

const bodySchema = z.object({ message: z.string().trim().min(1).max(500) });


async function askGemini(turns: Array<{ role: "user" | "assistant"; content: string }>): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_CHAT_MODEL ?? process.env.GEMINI_JUDGE_MODEL ?? "gemini-2.5-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: toGeminiContents(turns),
      generationConfig: { maxOutputTokens: 400, temperature: 0.4 },
    }),
  });
  if (!res.ok) throw new Error(`gemini_${res.status}`);
  const body = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  return body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim() || null;
}

export async function POST(request: NextRequest) {
  const me = await getCurrentProfile();
  if (!me) return NextResponse.json({ error: "sign_in_required" }, { status: 401 });
  const hasGemini = !!process.env.GEMINI_API_KEY;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!hasGemini && !key) return NextResponse.json({ error: "unavailable", message: "The English helper is not available yet." }, { status: 503 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid", message: "Type a question up to 500 characters." }, { status: 400 });

  const supabase = await createServerSupabase();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabase.from("assistant_messages").select("id", { count: "exact", head: true }).eq("user_id", me.id).eq("role", "user").gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT) return NextResponse.json({ error: "limit", message: "You have reached today's limit. Try again tomorrow." }, { status: 429 });

  const { data: history } = await supabase.from("assistant_messages").select("role, content").eq("user_id", me.id).order("created_at", { ascending: false }).limit(8);
  const messages = [...(history ?? [])].reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content as string }));
  messages.push({ role: "user", content: parsed.data.message });

  let reply: string | null;
  try {
    reply = hasGemini ? await askGemini(messages) : await askAnthropic(key!, messages);
  } catch {
    return NextResponse.json({ error: "upstream", message: "The helper is busy. Please try again." }, { status: 502 });
  }
  if (!reply) reply = "Sorry, I could not answer that. Try rephrasing.";
  const admin = createServiceSupabase();
  await admin.from("assistant_messages").insert([
    { user_id: me.id, role: "user", content: parsed.data.message },
    { user_id: me.id, role: "assistant", content: reply.slice(0, 4000) },
  ]);
  return NextResponse.json({ reply });
}

async function askAnthropic(key: string, messages: Array<{ role: "user" | "assistant"; content: string }>): Promise<string | null> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_CHAT_MODEL ?? "claude-haiku-5-5",
      max_tokens: 400,
      system: SYSTEM,
      messages,
    }),
  });
  if (!res.ok) throw new Error(`anthropic_${res.status}`);
  const body = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
  return body.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim() || null;
}
