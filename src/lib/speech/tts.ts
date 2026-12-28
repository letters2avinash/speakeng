import "server-only";

/**
 * Text-to-speech with Gemini. Returns a WAV file so every browser can play it.
 * Gemini returns raw 16-bit mono PCM at 24 kHz; we add a WAV header.
 */
const DEFAULT_MODEL = "gemini-2.5-flash-preview-tts";
const VOICE = "Kore";
export const TTS_MAX_CHARS = 400;

function wavHeader(pcmBytes: number, sampleRate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcmBytes, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcmBytes, 40);
  return h;
}

export async function synthesizeSpeech(text: string): Promise<Buffer> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("TTS_NOT_CONFIGURED");
  const model = process.env.GEMINI_TTS_MODEL ?? DEFAULT_MODEL;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Say clearly, in a warm, natural teacher's voice at a calm pace: ${text}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
      },
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`TTS_HTTP_${res.status}`);
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
  };
  const inline = json.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) throw new Error("TTS_EMPTY");
  const rate = Number(/rate=(\d+)/.exec(inline.mimeType ?? "")?.[1] ?? 24000);
  const pcm = Buffer.from(inline.data, "base64");
  return Buffer.concat([wavHeader(pcm.length, rate), pcm]);
}
