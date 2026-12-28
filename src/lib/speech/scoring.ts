import type { JudgeResult, PhonemeIssue, PronunciationResult, ScoredFeedback, ScoringMode, SubScores } from "./types";

/**
 * Speaking Score. Pure, deterministic and unit tested.
 *
 * Principles (from the product brief):
 * - Score clarity, not native accent. Indian accents are fine.
 * - Flag only what hurts understanding: v/w, z/j, s/sh, vowel length, and added vowels ("iskool").
 * - Strict mode (for test-takers) counts more differences, at a higher weight.
 */

export const WEIGHTS = {
  clarity: 0.3,
  fluency: 0.2,
  rhythmStress: 0.15,
  grammar: 0.15,
  vocabulary: 0.1,
  relevance: 0.1,
} as const;

/** Sound contrasts that hurt understanding. Matched on the target sound. */
export const UNDERSTANDING_CATEGORIES = {
  "v-w": ["v", "w"],
  "z-j": ["z", "dʒ", "j", "ʒ"],
  "s-sh": ["s", "ʃ"],
  "vowel-length": ["ɪ", "iː", "ʊ", "uː", "ɒ", "ɔː", "æ", "ɑː", "ʌ", "ɜː"],
  "added-vowel": ["ə-epenthesis"],
} as const;

export type IssueClass = "understanding" | "accent" | "stress";

export function classifyIssue(issue: PhonemeIssue): IssueClass {
  if (issue.kind === "stress") return "stress";
  if (issue.kind === "insertion" && issue.target === "ə-epenthesis") return "understanding";
  const flagged = Object.values(UNDERSTANDING_CATEGORIES).some((list) => (list as readonly string[]).includes(issue.target));
  if (flagged && issue.accuracy < 70) return "understanding";
  return "accent";
}

/** Points deducted from clarity per issue. Standard mode penalises understanding issues only. */
export function penaltyFor(cls: IssueClass, mode: ScoringMode): number {
  if (mode === "strict") {
    return cls === "understanding" ? 6 : cls === "stress" ? 4 : 2;
  }
  return cls === "understanding" ? 4 : 0;
}

export function clarityScore(pron: PronunciationResult, mode: ScoringMode): number {
  const penalty = pron.issues.reduce((sum, i) => sum + penaltyFor(classifyIssue(i), mode), 0);
  const base = pron.accuracy * 0.85 + pron.completeness * 0.15;
  return clamp(Math.round(base - penalty));
}

export function rhythmStressScore(pron: PronunciationResult, mode: ScoringMode): number {
  const stressIssues = pron.issues.filter((i) => i.kind === "stress").length;
  const penalty = stressIssues * (mode === "strict" ? 6 : 3);
  return clamp(Math.round(pron.prosody - penalty));
}

export function composeSubScores(pron: PronunciationResult, judge: JudgeResult, mode: ScoringMode): SubScores {
  return {
    clarity: clarityScore(pron, mode),
    fluency: clamp(Math.round(judge.fluency)),
    rhythmStress: rhythmStressScore(pron, mode),
    grammar: clamp(Math.round(judge.grammar)),
    vocabulary: clamp(Math.round(judge.vocabulary)),
    relevance: clamp(Math.round(judge.relevance)),
    confidence: clamp(Math.round(judge.confidence)),
  };
}

/** Weighted Speaking Score. Confidence is shown as a sub-score and is not part of the overall. */
export function overallScore(sub: SubScores): number {
  const total =
    sub.clarity * WEIGHTS.clarity +
    sub.fluency * WEIGHTS.fluency +
    sub.rhythmStress * WEIGHTS.rhythmStress +
    sub.grammar * WEIGHTS.grammar +
    sub.vocabulary * WEIGHTS.vocabulary +
    sub.relevance * WEIGHTS.relevance;
  return clamp(Math.round(total));
}

export function bandFor(overall: number): ScoredFeedback["band"] {
  if (overall >= 85) return "advanced";
  if (overall >= 70) return "proficient";
  if (overall >= 50) return "competent";
  return "developing";
}

const SEVERITY_ORDER = { understanding: 0, grammar: 1, fluency: 2, other: 3 } as const;

/** The 2 to 3 things to fix first, ranked by how much they hurt understanding. */
export function topFixes(pron: PronunciationResult, judge: JudgeResult, mode: ScoringMode, max = 3): ScoredFeedback["fixes"] {
  const fromSound = pron.issues
    .filter((i) => {
      const c = classifyIssue(i);
      return c === "understanding" || c === "stress" || (mode === "strict" && c === "accent");
    })
    .map((i) => ({
      spot: i.word,
      issue: describeSoundIssue(i),
      tip: tipForSound(i),
      severity: classifyIssue(i) === "understanding" ? ("understanding" as const) : ("other" as const),
    }));
  const fromJudge = judge.fixes.map((f) => ({
    spot: f.quote,
    issue: f.issue,
    tip: f.tip,
    severity: f.category === "fluency" ? ("fluency" as const) : ("grammar" as const),
  }));
  return [...fromSound, ...fromJudge]
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
    .slice(0, max);
}

function describeSoundIssue(i: PhonemeIssue): string {
  if (i.kind === "insertion") return `An extra vowel sound was added in "${i.word}".`;
  if (i.kind === "stress") return `The stress in "${i.word}" landed on the wrong syllable.`;
  if (i.heard) return `"${i.target}" in "${i.word}" sounded like "${i.heard}".`;
  return `The "${i.target}" sound in "${i.word}" was not clear.`;
}

function tipForSound(i: PhonemeIssue): string {
  if (i.kind === "insertion") return "Say the consonant cluster straight through, without a vowel in the middle.";
  if (i.kind === "stress") return "Put the main stress on the syllable that is longest and loudest.";
  if (i.target === "v" || i.target === "w") return "For v, let your upper teeth touch your lower lip. For w, round your lips without touching teeth.";
  if (i.target === "z" || i.target === "dʒ" || i.target === "j") return "Keep z buzzing. For j, use the sound in 'jump', not a soft 'z'.";
  if (i.target === "s" || i.target === "ʃ") return "For s, keep the tongue near the ridge. For sh, round the lips slightly and pull the tongue back.";
  return "Hold the vowel for the right length. Short and long vowels change meaning, as in 'ship' and 'sheep'.";
}

export function buildFeedback(pron: PronunciationResult, judge: JudgeResult, mode: ScoringMode): ScoredFeedback {
  const sub = composeSubScores(pron, judge, mode);
  const overall = overallScore(sub);
  return {
    words: pron.words ?? null,
    overall,
    band: bandFor(overall),
    sub,
    fixes: topFixes(pron, judge, mode),
    modelAnswer: judge.modelAnswer,
    mode,
  };
}

/** Cost estimate for one attempt, in micro-dollars (1e-6 USD). Rates are estimates; see DECISIONS.md D-031. */
export const COST_RATES = {
  /** Azure pronunciation assessment, USD per audio second (unverified: about $1 per hour). */
  pronunciationPerSecond: 1 / 3600,
  /** Gemini audio input, USD per million tokens (unverified: about $1). */
  judgeAudioInputPerMillion: 1.0,
  /** Gemini text input and output, USD per million tokens (unverified: about $0.30 in, $2.50 out). */
  judgeTextInputPerMillion: 0.3,
  judgeTextOutputPerMillion: 2.5,
  /** Audio tokens per second, per Gemini docs (32 tokens per second). */
  audioTokensPerSecond: 32,
} as const;

export function pronunciationCostMicroUsd(audioSeconds: number): number {
  return Math.round(audioSeconds * COST_RATES.pronunciationPerSecond * 1_000_000);
}

export function judgeCostMicroUsd(audioSeconds: number, promptTokens = 900, outputTokens = 450): number {
  const audio = audioSeconds * COST_RATES.audioTokensPerSecond * (COST_RATES.judgeAudioInputPerMillion / 1_000_000);
  const text = promptTokens * (COST_RATES.judgeTextInputPerMillion / 1_000_000);
  const out = outputTokens * (COST_RATES.judgeTextOutputPerMillion / 1_000_000);
  return Math.round((audio + text + out) * 1_000_000);
}

function clamp(n: number, lo = 0, hi = 100): number {
  if (Number.isNaN(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}
