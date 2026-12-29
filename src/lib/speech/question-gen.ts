import "server-only";
import { createServiceSupabase } from "@/lib/supabase/server";

/** Word ranges per speaking type. Clear Voice Reading passages are 70 to 100 words. */
export const WORD_RANGE: Record<string, [number, number]> = {
  "echo-chamber": [8, 16],
  "clear-voice-reading": [70, 100],
  "scene-sketch": [15, 30],
  "quick-quips": [6, 12],
  "story-relay": [12, 20],
  "spotlight-talk": [8, 14],
  "open-floor": [8, 14],
  "hot-seat": [8, 14],
};

const LEVEL_MIX = "Mix the levels: about 40% easy, 40% medium and 20% hard.";

const GUIDE: Record<string, string> = {
  "echo-chamber": "One everyday English sentence for the learner to repeat exactly. Use a wide range of sounds, rhythms and grammar.",
  "clear-voice-reading": "A short passage of 70 to 100 words in 4 or 5 sentences, about everyday life, school, work, travel or community. The learner reads it aloud clearly.",
  "scene-sketch": "A vivid, concrete scene in a real place (a street, a station, a classroom, a market), 15 to 30 words. Describe only what can be seen, so it can be matched to a photo.",
  "quick-quips": "A short, quick everyday question or prompt for a fast spoken reply (for example, a greeting, a small choice or a reaction).",
  "story-relay": "The opening of a short story of 12 to 20 words that the learner will continue and retell.",
  "spotlight-talk": "A topic for a short talk of about one minute, such as a hobby, a place, a person or a plan.",
  "open-floor": "An opinion question for a learner to answer in their own words, for example about technology, society, habits or the environment.",
  "hot-seat": "A direct question for the learner to answer on the spot, about their life, preferences or experiences.",
};

type Item = { prompt: string; keywords: string[]; difficulty: "easy" | "medium" | "hard" };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Asks the model for a batch of questions for one speaking type. */
async function askModel(slug: string, name: string, count: number): Promise<Item[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("NO_KEY");
  const model = process.env.GEMINI_NEWS_MODEL ?? "gemini-flash-latest";
  const [lo, hi] = WORD_RANGE[slug];
  const prompt = `You write practice questions for an English speaking test app for Indian learners.
Task type: ${name}. ${GUIDE[slug]}
Write ${count} different questions. Each must be ${lo} to ${hi} words. Use plain, natural English. Do not repeat any question. Do not include names of real people, brands or places that could be defamatory. ${LEVEL_MIX}
Return JSON: an array of objects with "prompt" (the question text), "keywords" (3 to 6 lowercase words that a good answer would use) and "difficulty" ("easy", "medium" or "hard").`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.9 } }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`gemini_${res.status}`);
  const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
  return JSON.parse(text) as Item[];
}

/** Generates one batch, checks it, and saves the valid questions. Returns how many were saved. */
export async function generateBatch(slug: string, count = 30): Promise<{ saved: number; rejected: number; reason?: string }> {
  const admin = createServiceSupabase();
  const { data: task } = await admin.from("speaking_task_types").select("id, name").eq("slug", slug).maybeSingle();
  if (!task) return { saved: 0, rejected: 0, reason: "NO_TASK" };
  const { data: existing } = await admin.from("speaking_questions").select("prompt_text, sort_order").eq("task_type_id", task.id);
  const seen = new Set((existing ?? []).map((r) => norm(String(r.prompt_text))));
  const maxSort = Math.max(0, ...(existing ?? []).map((r) => Number(r.sort_order) || 0));
  const [lo, hi] = WORD_RANGE[slug];

  const items = await askModel(slug, String(task.name), count);
  const rows: Array<Record<string, unknown>> = [];
  let rejected = 0;
  for (const it of items) {
    const p = typeof it.prompt === "string" ? it.prompt.trim() : "";
    const n = words(p);
    const key = norm(p);
    const ok = n >= lo && n <= hi && /[.?!]$/.test(p) && key.length > 0 && !seen.has(key);
    if (!ok) {
      rejected++;
      continue;
    }
    seen.add(key);
    // The table uses starter / core / stretch.
    const LEVEL: Record<string, string> = { easy: "starter", medium: "core", hard: "stretch" };
    const level = LEVEL[String(it.difficulty)] ?? "core";
    const keywords = Array.isArray(it.keywords) ? it.keywords.map((k) => String(k).toLowerCase()).slice(0, 6) : [];
    rows.push({
      task_type_id: task.id,
      prompt_text: p,
      context_text: "",
      target_keywords: keywords,
      difficulty: level,
      sort_order: maxSort + rows.length + 1,
      is_active: true,
    });
  }
  if (rows.length) {
    const { error } = await admin.from("speaking_questions").insert(rows);
    if (error) return { saved: 0, rejected, reason: "INSERT_FAILED" };
  }
  return { saved: rows.length, rejected };
}
