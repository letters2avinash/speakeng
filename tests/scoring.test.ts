import { describe, it, expect } from "vitest";
import {
  classifyIssue, clarityScore, rhythmStressScore, overallScore, bandFor, topFixes, buildFeedback,
  judgeCostMicroUsd, pronunciationCostMicroUsd, WEIGHTS,
} from "@/lib/speech/scoring";
import type { JudgeResult, PhonemeIssue, PronunciationResult } from "@/lib/speech/types";

const pron = (over: Partial<PronunciationResult> = {}): PronunciationResult => ({
  engine: "test", accuracy: 90, prosody: 85, completeness: 100, issues: [], isMock: false, ...over,
});
const judge = (over: Partial<JudgeResult> = {}): JudgeResult => ({
  engine: "test", fluency: 80, grammar: 80, vocabulary: 80, relevance: 80, confidence: 70,
  fillers: 0, pauses: 0, restarts: 0, fixes: [], modelAnswer: "A clear model answer.", isMock: false, costMicroUsd: 0, ...over,
});
const issue = (over: Partial<PhonemeIssue>): PhonemeIssue => ({
  word: "school", target: "s", heard: null, accuracy: 40, kind: "substitution", ...over,
});

describe("weights", () => {
  it("add up to 1", () => {
    const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });
});

describe("issue classification: flag only what hurts understanding", () => {
  it("flags v/w, z/j, s/sh, vowel length and added vowels", () => {
    expect(classifyIssue(issue({ target: "v", accuracy: 30 }))).toBe("understanding");
    expect(classifyIssue(issue({ target: "w", accuracy: 30 }))).toBe("understanding");
    expect(classifyIssue(issue({ target: "z", accuracy: 30 }))).toBe("understanding");
    expect(classifyIssue(issue({ target: "ʃ", accuracy: 30 }))).toBe("understanding");
    expect(classifyIssue(issue({ target: "iː", accuracy: 30 }))).toBe("understanding");
    expect(classifyIssue(issue({ target: "ə-epenthesis", word: "school", kind: "insertion" }))).toBe("understanding");
  });
  it("does not flag ordinary accent features such as retroflex t or th to t", () => {
    expect(classifyIssue(issue({ target: "t", accuracy: 20 }))).toBe("accent");
    expect(classifyIssue(issue({ target: "θ", accuracy: 20 }))).toBe("accent");
  });
  it("a mild v/w wobble above 70 accuracy is not counted as understanding", () => {
    expect(classifyIssue(issue({ target: "v", accuracy: 75 }))).toBe("accent");
  });
  it("stress issues are their own class", () => {
    expect(classifyIssue(issue({ kind: "stress", target: "stress" }))).toBe("stress");
  });
});

describe("clarity", () => {
  it("does not penalise a clean accent", () => {
    expect(clarityScore(pron({ issues: [issue({ target: "t", accuracy: 20 })] }), "standard")).toBe(
      clarityScore(pron(), "standard"),
    );
  });
  it("standard mode penalises understanding issues", () => {
    const clean = clarityScore(pron(), "standard");
    const flagged = clarityScore(pron({ issues: [issue({ target: "v", accuracy: 20 })] }), "standard");
    expect(flagged).toBeLessThan(clean);
  });
  it("strict mode penalises more than standard for the same issues", () => {
    const issues = [issue({ target: "v", accuracy: 20 }), issue({ target: "t", accuracy: 20 })];
    expect(clarityScore(pron({ issues }), "strict")).toBeLessThan(clarityScore(pron({ issues }), "standard"));
  });
  it("stays within 0 to 100", () => {
    const many = Array.from({ length: 40 }, () => issue({ target: "v", accuracy: 10 }));
    expect(clarityScore(pron({ issues: many }), "strict")).toBe(0);
    expect(clarityScore(pron({ accuracy: 100, completeness: 100 }), "standard")).toBeLessThanOrEqual(100);
  });
});

describe("rhythm and stress", () => {
  it("penalises wrong stress placement, more in strict mode", () => {
    const stress = [issue({ kind: "stress", target: "stress", word: "record" })];
    const base = rhythmStressScore(pron(), "standard");
    expect(rhythmStressScore(pron({ issues: stress }), "standard")).toBeLessThan(base);
    expect(rhythmStressScore(pron({ issues: stress }), "strict")).toBeLessThan(rhythmStressScore(pron({ issues: stress }), "standard"));
  });
});

describe("overall score and bands", () => {
  it("is the weighted sum of sub-scores, rounded", () => {
    const sub = { clarity: 80, fluency: 70, rhythmStress: 60, grammar: 90, vocabulary: 50, relevance: 100, confidence: 0 };
    const expected = Math.round(80 * 0.3 + 70 * 0.2 + 60 * 0.15 + 90 * 0.15 + 50 * 0.1 + 100 * 0.1);
    expect(overallScore(sub)).toBe(expected);
  });
  it("confidence is not part of the overall", () => {
    const a = overallScore({ clarity: 80, fluency: 80, rhythmStress: 80, grammar: 80, vocabulary: 80, relevance: 80, confidence: 0 });
    const b = overallScore({ clarity: 80, fluency: 80, rhythmStress: 80, grammar: 80, vocabulary: 80, relevance: 80, confidence: 100 });
    expect(a).toBe(b);
  });
  it("maps scores to bands", () => {
    expect(bandFor(49)).toBe("developing");
    expect(bandFor(50)).toBe("competent");
    expect(bandFor(70)).toBe("proficient");
    expect(bandFor(85)).toBe("advanced");
  });
});

describe("feedback", () => {
  it("returns at most three fixes, understanding issues first", () => {
    const pr = pron({
      issues: [
        issue({ target: "t", accuracy: 20, word: "tea" }),
        issue({ target: "v", accuracy: 20, word: "very" }),
        issue({ target: "ə-epenthesis", kind: "insertion", word: "school" }),
      ],
    });
    const fixes = topFixes(pr, judge({ fixes: [{ quote: "I goes", category: "grammar", issue: "Subject verb agreement", tip: "Use goes." }] }), "standard");
    expect(fixes.length).toBeLessThanOrEqual(3);
    expect(fixes[0]!.severity).toBe("understanding");
    expect(fixes.some((f) => f.spot === "tea")).toBe(false); // accent is not flagged in standard mode
  });
  it("strict mode also lists accent differences", () => {
    const pr = pron({ issues: [issue({ target: "t", accuracy: 20, word: "tea" })] });
    const fixes = topFixes(pr, judge(), "strict");
    expect(fixes.some((f) => f.spot === "tea")).toBe(true);
  });
  it("buildFeedback ties the parts together", () => {
    const fb = buildFeedback(pron(), judge(), "standard");
    expect(fb.overall).toBe(overallScore(fb.sub));
    expect(fb.band).toBe(bandFor(fb.overall));
    expect(fb.modelAnswer).toBe("A clear model answer.");
  });
});

describe("cost estimates", () => {
  it("a 30 second answer is estimated at about one US cent (see D-031)", () => {
    const total = pronunciationCostMicroUsd(30) + judgeCostMicroUsd(30);
    expect(total).toBeGreaterThan(5_000); // above half a cent
    expect(total).toBeLessThan(20_000); // under two cents
  });
  it("cost grows with audio length", () => {
    expect(judgeCostMicroUsd(60)).toBeGreaterThan(judgeCostMicroUsd(10));
  });
});

import { istDayStartIso, withinDailyLimit } from "@/lib/billing/limits";
import { providerChoice } from "@/lib/speech/pipeline";
import { mockPronunciation, mockJudge } from "@/lib/speech/mock";
import { parseWav, encodeWav } from "@/lib/audio/wav";

describe("daily limits use India time", () => {
  it("the day starts at 00:00 IST, which is 18:30 UTC the previous day", () => {
    // 10 Mar 10:00 UTC is 15:30 IST on 10 Mar, so the IST day began at 18:30 UTC on 9 Mar.
    expect(istDayStartIso(new Date("2026-03-10T10:00:00Z"))).toBe("2026-03-09T18:30:00.000Z");
    // 10 Mar 18:00 UTC is 23:30 IST on 10 Mar, which is still 10 Mar, so the day began at 18:30 UTC on 9 Mar.
    expect(istDayStartIso(new Date("2026-03-10T18:00:00Z"))).toBe("2026-03-09T18:30:00.000Z");
    // 10 Mar 19:00 UTC is 00:30 IST on 11 Mar, so a new IST day began at 18:30 UTC on 10 Mar.
    expect(istDayStartIso(new Date("2026-03-10T19:00:00Z"))).toBe("2026-03-10T18:30:00.000Z");
  });
  it("allows attempts below the limit only", () => {
    expect(withinDailyLimit(14)).toBe(true);
    expect(withinDailyLimit(15)).toBe(false);
  });
});

describe("provider choice falls back to mock without keys", () => {
  it("uses mock when nothing is configured", () => {
    expect(providerChoice({})).toEqual({ pronunciation: "mock", judge: "mock" });
  });
  it("uses azure and gemini only when both the switch and the key are set", () => {
    expect(providerChoice({ SPEECH_PRONUNCIATION_PROVIDER: "azure" })).toEqual({ pronunciation: "mock", judge: "mock" });
    expect(providerChoice({ SPEECH_PRONUNCIATION_PROVIDER: "azure", AZURE_SPEECH_KEY: "k", SPEECH_JUDGE_PROVIDER: "gemini", GEMINI_API_KEY: "g" }))
      .toEqual({ pronunciation: "azure", judge: "gemini" });
  });
});

describe("mock engines", () => {
  const audio = encodeWav(new Float32Array(16000));
  it("are deterministic for the same audio and text", () => {
    expect(mockPronunciation(audio, "I am going to the bank")).toEqual(mockPronunciation(audio, "I am going to the bank"));
  });
  it("are always marked as mock", () => {
    expect(mockPronunciation(audio, "hello").isMock).toBe(true);
    expect(mockJudge(audio, { task: "x", question: "q", keywords: ["a"], durationSeconds: 1 }).isMock).toBe(true);
  });
  it("keep every score in range", () => {
    const p = mockPronunciation(audio, "one two three");
    for (const v of [p.accuracy, p.prosody, p.completeness]) expect(v).toBeGreaterThanOrEqual(0);
    const j = mockJudge(audio, { task: "x", question: "q", keywords: [], durationSeconds: 1 });
    for (const v of [j.fluency, j.grammar, j.vocabulary, j.relevance, j.confidence]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
  });
  it("echo prompts use the sentence itself as the model answer", () => {
    const j = mockJudge(audio, { task: "Echo Chamber", question: "x", keywords: [], echoTarget: "I am going to the bank.", durationSeconds: 1 });
    expect(j.modelAnswer.startsWith("I am going to the bank.")).toBe(true);
  });
  it("the WAV from the encoder parses as 16 kHz mono", () => {
    expect(parseWav(audio)).toMatchObject({ sampleRate: 16000, channels: 1 });
  });
});
