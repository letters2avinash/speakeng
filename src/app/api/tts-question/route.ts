import { NextRequest, NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/server";
import { synthesizeSpeech } from "@/lib/speech/tts";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Reads a listening question aloud by its id. The sentence itself never reaches the browser,
 * so it cannot be read from the page source.
 */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "BAD_ID" }, { status: 400 });
  const admin = createServiceSupabase();
  const { data } = await admin
    .from("speaking_questions")
    .select("prompt_text, is_active")
    .eq("id", id)
    .maybeSingle();
  if (!data || !data.is_active) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const text = String(data.prompt_text).replace(/^Repeat:\s*/, "").slice(0, 400);
  try {
    const wav = await synthesizeSpeech(text);
    return new NextResponse(new Uint8Array(wav), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" },
    });
  } catch {
    return NextResponse.json({ error: "TTS_UNAVAILABLE" }, { status: 503 });
  }
}
