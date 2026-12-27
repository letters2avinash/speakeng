import "server-only";
import type { JudgeResult } from "./types";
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
      generationConfig: { responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA, temperature: 0.2 },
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
