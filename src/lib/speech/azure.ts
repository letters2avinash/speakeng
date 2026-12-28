import "server-only";
import type { PhonemeIssue, PronunciationResult } from "./types";

/**
 * Azure AI Speech pronunciation assessment (REST, short audio).
 * Phoneme granularity, comprehensive dimension, scores on a 0-100 scale.
 * Limits: REST short audio takes up to about 60 seconds. Longer answers use chunked calls (not yet built).
 * Note: Azure reports per-phoneme accuracy. Heard-sound labels come from the engine's alternates when present.
 */

const CONFUSABLE_TARGETS = new Set(["v", "w", "z", "dʒ", "j", "s", "ʃ", "ɪ", "iː", "ʊ", "uː", "æ", "ɑː", "ə"]);
const SAPI_TO_IPA: Record<string, string> = { S: "ʃ", Z: "ʒ", dZ: "dʒ", tS: "tʃ", T: "θ", D: "ð", ae: "æ", aa: "ɑː", iy: "iː", ih: "ɪ", uw: "uː", uh: "ʊ", ax: "ə" };

type AzureWord = {
  Word: string;
  ErrorType?: string;
  PronunciationAssessment?: { AccuracyScore?: number; ErrorType?: string };
  Phonemes?: Array<{ Phoneme: string; PronunciationAssessment?: { AccuracyScore?: number } }>;
  Syllables?: Array<{ Syllable: string; PronunciationAssessment?: { AccuracyScore?: number } }>;
};

export async function azurePronunciation(
  wav: Uint8Array,
  referenceText: string,
  opts: { key: string; region: string; fetchImpl?: typeof fetch },
): Promise<PronunciationResult> {
  const config = Buffer.from(
    JSON.stringify({ ReferenceText: referenceText, GradingSystem: "HundredMark", Granularity: "Phoneme", Dimension: "Comprehensive", EnableMiscue: true }),
    "utf8",
  ).toString("base64");
  const url = `https://${opts.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-IN&format=detailed`;
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": opts.key,
      "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
      Accept: "application/json",
      "Pronunciation-Assessment": config,
    },
    body: wav as unknown as BodyInit,
  });
  if (!res.ok) throw new Error(`azure_http_${res.status}`);
  const body = (await res.json()) as { RecognitionStatus?: string; NBest?: Array<{ PronunciationAssessment?: Record<string, number>; Words?: AzureWord[] }> };
  if (body.RecognitionStatus && body.RecognitionStatus !== "Success") throw new Error(`azure_${body.RecognitionStatus}`);
  const best = body.NBest?.[0];
  if (!best?.PronunciationAssessment) throw new Error("azure_no_result");

  const issues: PhonemeIssue[] = [];
  const words: Array<{ word: string; status: "good" | "average" | "bad" | "omitted" | "wrong_order" }> = [];
  for (const w of best.Words ?? []) {
    const wordAcc = w.PronunciationAssessment?.AccuracyScore ?? 100;
    const wordErr = w.PronunciationAssessment?.ErrorType ?? w.ErrorType ?? "None";
    const status = wordErr === "Omission" ? "omitted" : wordErr === "Mispronunciation" ? (wordAcc < 60 ? "bad" : "average") : wordAcc >= 85 ? "good" : wordAcc >= 60 ? "average" : "bad";
    words.push({ word: w.Word, status });
    const word = w.Word;
    const errorType = w.PronunciationAssessment?.ErrorType ?? w.ErrorType ?? "None";
    if (errorType === "Omission") issues.push({ word, target: word, heard: null, accuracy: 0, kind: "omission" });
    if (errorType === "Insertion") issues.push({ word, target: "ə-epenthesis", heard: null, accuracy: 0, kind: "insertion" });
    for (const p of w.Phonemes ?? []) {
      const acc = p.PronunciationAssessment?.AccuracyScore ?? 100;
      const target = SAPI_TO_IPA[p.Phoneme] ?? p.Phoneme;
      if (acc < 60 && CONFUSABLE_TARGETS.has(target)) {
        issues.push({ word, target, heard: null, accuracy: Math.round(acc), kind: "substitution" });
      }
    }
    const syl = (w.Syllables ?? []).map((s) => s.PronunciationAssessment?.AccuracyScore ?? 100);
    if (syl.length > 1 && Math.max(...syl) - Math.min(...syl) > 45) {
      issues.push({ word, target: "stress", heard: null, accuracy: Math.round(Math.min(...syl)), kind: "stress" });
    }
  }
  const pa = best.PronunciationAssessment;
  return {
    words,
    engine: "azure-pronunciation",
    accuracy: Math.round(pa.AccuracyScore ?? 0),
    prosody: Math.round(pa.ProsodyScore ?? 0),
    completeness: Math.round(pa.CompletenessScore ?? 0),
    issues,
    isMock: false,
  };
}


/**
 * Free-form transcription (no reference text). Used before assessment for unscripted tasks,
 * where the learner's own words are the reference. See DECISIONS.md D-029.
 */
export async function azureTranscribe(wav: Uint8Array, opts: { key: string; region: string; fetchImpl?: typeof fetch }): Promise<string> {
  const url = `https://${opts.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-IN&format=simple`;
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(url, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": opts.key, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000", Accept: "application/json" },
    body: wav as unknown as BodyInit,
  });
  if (!res.ok) throw new Error(`azure_http_${res.status}`);
  const body = (await res.json()) as { RecognitionStatus?: string; DisplayText?: string };
  if (body.RecognitionStatus !== "Success" || !body.DisplayText) throw new Error("azure_no_speech");
  return body.DisplayText.replace(/[.?!]+$/, "");
}
