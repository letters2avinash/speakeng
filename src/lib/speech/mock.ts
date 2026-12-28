import { createHash } from "node:crypto";
import type { JudgeResult, PronunciationResult, PhonemeIssue } from "./types";

/**
 * Mock engines. Deterministic: the same audio and question always give the same scores.
 * Every result is marked isMock, which keeps it off leaderboards and shows a demo notice in the UI.
 */

function rng(seed: string) {
  const h = createHash("sha256").update(seed).digest();
  let i = 0;
  return () => {
    const v = h[i % h.length]! / 255;
    i++;
    return v;
  };
}

const POOL: Array<Pick<PhonemeIssue, "target" | "heard" | "kind">> = [
  { target: "v", heard: "w", kind: "substitution" },
  { target: "ə-epenthesis", heard: null, kind: "insertion" },
  { target: "iː", heard: "ɪ", kind: "substitution" },
  { target: "ʃ", heard: "s", kind: "substitution" },
  { target: "t", heard: "t̪", kind: "substitution" },
];

export function mockPronunciation(audio: Uint8Array, referenceText: string): PronunciationResult {
  const r = rng(`pron:${createHash("sha256").update(audio).digest("hex")}:${referenceText}`);
  const words = referenceText.split(/\s+/).filter(Boolean);
  const count = Math.floor(r() * 3); // 0 to 2 issues
  const issues: PhonemeIssue[] = [];
  for (let i = 0; i < count; i++) {
    const pick = POOL[Math.floor(r() * POOL.length)]!;
    const word = words[Math.floor(r() * Math.max(1, words.length))] ?? "";
    issues.push({ word, target: pick.target, heard: pick.heard, kind: pick.kind, accuracy: 30 + Math.floor(r() * 30) });
  }
  const wordResults = words.map((w, i) => {
    const roll = r();
    const status = roll < 0.7 ? "good" : roll < 0.88 ? "average" : roll < 0.96 ? "bad" : "omitted";
    return { word: w, status: (i === 0 ? "good" : status) as "good" | "average" | "bad" | "omitted" };
  });
  return {
    words: wordResults,
    engine: "mock-pronunciation",
    accuracy: 72 + Math.floor(r() * 23),
    prosody: 65 + Math.floor(r() * 27),
    completeness: 85 + Math.floor(r() * 16),
    issues,
    isMock: true,
  };
}

export function mockJudge(audio: Uint8Array, prompt: { task: string; question: string; keywords: string[]; echoTarget?: string; durationSeconds: number }): JudgeResult {
  const r = rng(`judge:${createHash("sha256").update(audio).digest("hex")}:${prompt.question}`);
  const score = () => 55 + Math.floor(r() * 36);
  const kw = prompt.keywords.slice(0, 2).join(" and ") || "this topic";
  const modelAnswer = prompt.echoTarget
    ? prompt.echoTarget
    : `Here is a clear answer. I would talk about ${kw}, give one real reason, and end with a short example from my own life.`;
  return {
    engine: "mock-judge",
    fluency: score(),
    grammar: score(),
    vocabulary: score(),
    relevance: score(),
    confidence: score(),
    fillers: Math.floor(r() * 4),
    pauses: Math.floor(r() * 4),
    restarts: Math.floor(r() * 2),
    fixes: [
      {
        quote: "whole answer",
        category: "fluency",
        issue: "Some pauses were longer than needed.",
        tip: "Plan the first sentence, then speak in short phrases with small breaths.",
      },
    ],
    modelAnswer: `${modelAnswer} (Demo model answer: real feedback needs the judge provider.)`,
    isMock: true,
    costMicroUsd: 0,
  };
}

