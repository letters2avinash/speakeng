import { NextRequest, NextResponse } from "next/server";
import { synthesizeSpeech, TTS_MAX_CHARS } from "@/lib/speech/tts";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * GET /api/tts?text=... returns a WAV of the text. Identical requests are cached at the edge,
 * so each sentence is generated once and then served for free.
 */
export async function GET(req: NextRequest) {
  const text = (req.nextUrl.searchParams.get("text") ?? "").trim();
  if (!text || text.length > TTS_MAX_CHARS) {
    return NextResponse.json({ error: "BAD_TEXT" }, { status: 400 });
  }
  try {
    const wav = await synthesizeSpeech(text);
    return new NextResponse(new Uint8Array(wav), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable",
      },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error("tts failed", detail);
    return NextResponse.json({ error: "TTS_UNAVAILABLE", detail }, { status: 503 });
  }
}
