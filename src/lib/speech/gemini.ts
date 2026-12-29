import "server-only";
import type { JudgeResult, PronunciationResult } from "./types";
import { judgeCostMicroUsd } from "./scoring";

/**
 * Audio-native judge (Gemini). Listens to the whole answer and scores fluency, grammar, vocabulary and relevance.
 * It is told to ignore accent: scoring for accent is handled by the pronunciation engine, under the clarity rules.
 */

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    fluency: { type: "INTEGER" },
    grammar: { type: "INTEGER" },
    vocabulary: { type: "INTEGER" },
    relevance: { type: "INTEGER" },
    confidence: { type: "INTEGER" },
    fillers: { type: "INTEGER" },
    pauses: { type: "INTEGER" },
    restarts: { type: "INTEGER" },
    fixes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          quote: { type: "STRING" },
          category: { type: "STRING", enum: ["grammar", "vocabulary", "fluency", "relevance"] },
          issue: { type: "STRING" },
          tip: { type: "STRING" },
        },
        required: ["quote", "category", "issue", "tip"],
      },
    },
    modelAnswer: { type: "STRING" },
  },
  required: ["fluency", "grammar", "vocabulary", "relevance", "confidence", "fillers", "pauses", "restarts", "fixes", "modelAnswer"],
};

export function judgePrompt(task: { name: string; instructions: string }, question: string, mode: "standard" | "strict"): string {
  return [
    `You are an experienced English speaking examiner for Indian learners.`,
    `Task type: ${task.name}. ${task.instructions}`,
    `Question shown to the learner: """${question}"""`,
    `Listen to the whole audio answer. Score each dimension from 0 to 100.`,
    `- fluency: pauses, fillers (um, uh, like), restarts, steady pace. Do not penalise a pause that is clearly for thinking.`,
    `- grammar: accuracy of tense, agreement, articles and sentence structure.`,
    `- vocabulary: range and accuracy of word choice for the topic.`,
    `- relevance: does the answer address the question fully?`,
    `- confidence: steady voice, clear conviction.`,
    `Do NOT score accent. A clear Indian English accent is fine. Ignore pronunciation: a separate engine handles sounds.`,
    `Give 1 to 3 fixes. Each must quote the exact words from the learner (or "whole answer"), name the issue and give one practical tip.`,
    mode === "strict"
      ? `Strict mode: be exacting. Mark even small grammar slips and hesitations.`
      : `Standard mode: focus on what most affects a listener.`,
    `Then write a model answer of 60 to 90 words for the same question, at a level a learner can reach in a month.`,
    `Return only the JSON object described by the schema.`,
  ].join("\n");
}

export async function geminiJudge(
  audio: Uint8Array,
  mimeType: string,
  prompt: string,
  durationSeconds: number,
  opts: { key: string; model: string; fetchImpl?: typeof fetch },
): Promise<JudgeResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": opts.key },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ inline_data: { mime_type: mimeType, data: Buffer.from(audio).toString("base64") } }, { text: prompt }],
        },
      ],
      generationConfig: { responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA, temperature: 0.2, thinkingConfig: { thinkingBudget: 0 } },
    }),
  });
  if (!res.ok) throw new Error(`gemini_http_${res.status}`);
  const body = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const parsed = JSON.parse(text) as Omit<JudgeResult, "engine" | "isMock" | "costMicroUsd">;
  const cost = judgeCostMicroUsd(
    durationSeconds,
    body.usageMetadata?.promptTokenCount ?? 900,
    body.usageMetadata?.candidatesTokenCount ?? 450,
  );
  return { ...parsed, engine: `gemini:${opts.model}`, isMock: false, costMicroUsd: cost };
}

const PRON_SCHEMA = {
  type: "OBJECT",
  properties: {
    accuracy: { type: "INTEGER" },
    prosody: { type: "INTEGER" },
    completeness: { type: "INTEGER" },
    words: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          word: { type: "STRING" },
          status: { type: "STRING", enum: ["good", "average", "bad", "omitted", "wrong_order"] },
        },
        required: ["word", "status"],
      },
    },
    issues: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          word: { type: "STRING" },
          target: { type: "STRING", enum: ["v", "w", "z", "dʒ", "j", "s", "ʃ", "ɪ", "iː", "ʊ", "uː", "æ", "ɑː", "ə-epenthesis", "stress", "other"] },
          heard: { type: "STRING" },
          accuracy: { type: "INTEGER" },
          kind: { type: "STRING", enum: ["substitution", "omission", "insertion", "stress"] },
        },
        required: ["word", "target", "accuracy", "kind"],
      },
    },
  },
  required: ["accuracy", "prosody", "completeness", "words", "issues"],
};

/**
 * Pronunciation step using Gemini. Less precise than Azure's phoneme scores, but one key and much cheaper.
 * Scripted tasks pass the expected text. Unscripted tasks pass null and the judge notes the words it hears.
 */
export function pronunciationPrompt(referenceText: string | null): string {
  return [
    `You check how clearly a learner's English is spoken. Judge sounds only. Do NOT judge accent.`,
    referenceText
      ? `The learner was asked to say: """${referenceText}""". Compare what you hear with this text.`
      : `The learner answered freely. Listen to the words they say and judge only the sounds.`,
    `Flag ONLY problems that hurt understanding: v vs w, z vs j (dʒ), s vs sh (ʃ), short vs long vowels (ɪ/iː, ʊ/uː, æ/ɑː), and an extra vowel added inside a consonant cluster (e.g. "iskool" for "school", target "ə-epenthesis").`,
    `Also flag wrong word stress as kind "stress", and use target "other" for any other sound error you want to record (never flag ordinary accent features).`,
    `Give: accuracy (0-100, how clear the sounds are), prosody (0-100, natural rhythm and intonation), completeness (0-100, share of the expected words actually said; use 100 if no expected text).`,
    `For each issue give the word, the target sound, what you heard if you can tell, an accuracy 0-100 for that sound, and the kind.`,
    `Also give "words": every word of the expected text in order (or every word you hear if there is no expected text), each with a status: good (clear), average (understandable but not clean), bad (hard to understand or mispronounced), omitted (expected but not said), wrong_order (said out of place).`,
    `Return only the JSON object described by the schema.`,
  ].join("\n");
}

export async function geminiPronunciation(
  audio: Uint8Array,
  mimeType: string,
  referenceText: string | null,
  durationSeconds: number,
  opts: { key: string; model: string; fetchImpl?: typeof fetch },
): Promise<PronunciationResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": opts.key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inline_data: { mime_type: mimeType, data: Buffer.from(audio).toString("base64") } }, { text: pronunciationPrompt(referenceText) }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: PRON_SCHEMA, temperature: 0.1, thinkingConfig: { thinkingBudget: 0 } },
    }),
  });
  if (!res.ok) throw new Error(`gemini_http_${res.status}`);
  const body = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const parsed = JSON.parse(text) as {
    accuracy: number; prosody: number; completeness: number;
    words?: Array<{ word: string; status: "good" | "average" | "bad" | "omitted" | "wrong_order" }>;
    issues: Array<{ word: string; target: string; heard?: string; accuracy: number; kind: "substitution" | "omission" | "insertion" | "stress" }>;
  };
  void durationSeconds;
  return {
    engine: `gemini-pronunciation:${opts.model}`,
    accuracy: Math.round(parsed.accuracy),
    prosody: Math.round(parsed.prosody),
    completeness: Math.round(parsed.completeness),
    issues: parsed.issues.map((i) => ({
      word: i.word,
      target: i.target === "ə-epenthesis" || i.target === "stress" || i.target === "other" ? (i.target === "other" ? "accent" : i.target) : i.target,
      heard: i.heard ?? null,
      accuracy: Math.round(i.accuracy),
      kind: i.kind,
    })),
    words: (parsed.words ?? []).map((w) => ({ word: String(w.word), status: w.status })),
    isMock: false,
  };
}
