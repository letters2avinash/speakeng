/** Provider-neutral types. Engines are swappable; scoring depends only on these shapes. */

export type ScoringMode = "standard" | "strict";

/** A phoneme-level finding from the pronunciation engine. */
export type PhonemeIssue = {
  word: string;
  /** Target sound the learner should produce, IPA-like label, e.g. "v", "w", "s", "ʃ", "ɪ", "iː", "ə". */
  target: string;
  /** Sound the engine heard instead, when known. Null when the engine gives accuracy only. */
  heard: string | null;
  /** 0 to 100 accuracy for that sound. */
  accuracy: number;
  kind: "substitution" | "omission" | "insertion" | "stress";
};

export type WordStatus = "good" | "average" | "bad" | "omitted" | "wrong_order";
export type WordResult = { word: string; status: WordStatus };

export type PronunciationResult = {
  engine: string;
  /** Per-word status for the coloured transcript. Optional: engines that cannot provide it leave it out. */
  words?: WordResult[];
  /** Overall 0-100 accuracy from the engine (phoneme-weighted). */
  accuracy: number;
  /** 0-100 prosody (intonation and rhythm) from the engine. */
  prosody: number;
  /** 0-100 share of the reference text that was spoken. */
  completeness: number;
  issues: PhonemeIssue[];
  isMock: boolean;
};

export type JudgeFix = {
  /** Exact spot: a short quote from the learner's answer, or "whole answer". */
  quote: string;
  category: "grammar" | "vocabulary" | "fluency" | "relevance";
  issue: string;
  tip: string;
};

export type JudgeResult = {
  engine: string;
  fluency: number;
  grammar: number;
  vocabulary: number;
  relevance: number;
  confidence: number;
  /** Counts heard in the audio. Used for feedback, not scored twice. */
  fillers: number;
  pauses: number;
  restarts: number;
  fixes: JudgeFix[];
  modelAnswer: string;
  isMock: boolean;
  /** Estimated cost in micro-dollars for this call. */
  costMicroUsd: number;
};

export type SubScores = {
  clarity: number;
  fluency: number;
  rhythmStress: number;
  grammar: number;
  vocabulary: number;
  relevance: number;
  confidence: number;
};

export type ScoredFeedback = {
  words?: WordResult[] | null;
  overall: number;
  band: "developing" | "competent" | "proficient" | "advanced";
  sub: SubScores;
  fixes: Array<{ spot: string; issue: string; tip: string; severity: "understanding" | "grammar" | "fluency" | "other" }>;
  modelAnswer: string;
  mode: ScoringMode;
};
