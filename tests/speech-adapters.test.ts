import { describe, it, expect } from "vitest";
import { mockPronunciation } from "@/lib/speech/mock";
import { azurePronunciation, azureTranscribe } from "@/lib/speech/azure";
import { geminiJudge, judgePrompt } from "@/lib/speech/gemini";
import { encodeWav } from "@/lib/audio/wav";

const wav = encodeWav(new Float32Array(16000));

function fakeFetch(body: unknown, status = 200): typeof fetch {
  return (async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })) as typeof fetch;
}

describe("azure pronunciation adapter", () => {
  const azureBody = {
    RecognitionStatus: "Success",
    NBest: [
      {
        PronunciationAssessment: { AccuracyScore: 81, FluencyScore: 77, CompletenessScore: 100, ProsodyScore: 74 },
        Words: [
          {
            Word: "very",
            PronunciationAssessment: { AccuracyScore: 55, ErrorType: "Mispronunciation" },
            Phonemes: [{ Phoneme: "v", PronunciationAssessment: { AccuracyScore: 30 } }, { Phoneme: "ɛ", PronunciationAssessment: { AccuracyScore: 95 } }],
          },
          {
            Word: "school",
            PronunciationAssessment: { AccuracyScore: 70, ErrorType: "Insertion" },
            Phonemes: [{ Phoneme: "s", PronunciationAssessment: { AccuracyScore: 92 } }],
          },
          {
            Word: "photo",
            PronunciationAssessment: { AccuracyScore: 60, ErrorType: "None" },
            Phonemes: [{ Phoneme: "t", PronunciationAssessment: { AccuracyScore: 40 } }],
            Syllables: [{ Syllable: "pho", PronunciationAssessment: { AccuracyScore: 95 } }, { Syllable: "to", PronunciationAssessment: { AccuracyScore: 20 } }],
          },
        ],
      },
    ],
  };

  it("maps engine scores and flags only understanding-related sounds", async () => {
    const r = await azurePronunciation(wav, "very school photo", { key: "k", region: "centralindia", fetchImpl: fakeFetch(azureBody) });
    expect(r).toMatchObject({ engine: "azure-pronunciation", accuracy: 81, prosody: 74, completeness: 100, isMock: false });
    const kinds = r.issues.map((i) => `${i.kind}:${i.target}`);
    expect(kinds).toContain("substitution:v");
    expect(kinds).toContain("insertion:ə-epenthesis");
    expect(kinds).toContain("stress:stress");
    // "t" at 40 is an accent sound, not in the flagged list, so it is not an issue.
    expect(kinds).not.toContain("substitution:t");
  });

  it("throws on HTTP errors so the attempt fails instead of faking a score", async () => {
    await expect(azurePronunciation(wav, "x", { key: "k", region: "r", fetchImpl: fakeFetch({}, 401) })).rejects.toThrow("azure_http_401");
  });

  it("throws when the recognition did not succeed", async () => {
    await expect(
      azurePronunciation(wav, "x", { key: "k", region: "r", fetchImpl: fakeFetch({ RecognitionStatus: "NoMatch" }) }),
    ).rejects.toThrow("azure_NoMatch");
  });

  it("sends the pronunciation config header", async () => {
    let seenHeader = "";
    const spy = (async (_url: unknown, init?: RequestInit) => {
      seenHeader = new Headers(init?.headers).get("Pronunciation-Assessment") ?? "";
      return new Response(JSON.stringify(azureBody), { status: 200 });
    }) as typeof fetch;
    await azurePronunciation(wav, "very", { key: "k", region: "centralindia", fetchImpl: spy });
    const cfg = JSON.parse(Buffer.from(seenHeader, "base64").toString("utf8"));
    expect(cfg).toMatchObject({ ReferenceText: "very", Granularity: "Phoneme", GradingSystem: "HundredMark" });
  });
});

describe("azure transcription", () => {
  it("returns the recognised text without end punctuation", async () => {
    const text = await azureTranscribe(wav, { key: "k", region: "r", fetchImpl: fakeFetch({ RecognitionStatus: "Success", DisplayText: "I went to the bank." }) });
    expect(text).toBe("I went to the bank");
  });
  it("fails when no speech is found", async () => {
    await expect(azureTranscribe(wav, { key: "k", region: "r", fetchImpl: fakeFetch({ RecognitionStatus: "NoMatch" }) })).rejects.toThrow();
  });
});

describe("gemini judge adapter", () => {
  const judgeJson = {
    fluency: 72, grammar: 66, vocabulary: 70, relevance: 88, confidence: 61, fillers: 2, pauses: 3, restarts: 1,
    fixes: [{ quote: "I goes", category: "grammar", issue: "Verb agreement", tip: "Use go with I." }],
    modelAnswer: "I go to the library every evening to revise.",
  };
  const geminiBody = {
    candidates: [{ content: { parts: [{ text: JSON.stringify(judgeJson) }] } }],
    usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 300 },
  };

  it("parses the structured judgement and records an estimated cost", async () => {
    const r = await geminiJudge(wav, "audio/wav", judgePrompt({ name: "Spotlight Talk", instructions: "Speak for two minutes." }, "Talk about a teacher.", "standard"), 30, {
      key: "k", model: "gemini-2.5-flash", fetchImpl: fakeFetch(geminiBody),
    });
    expect(r).toMatchObject({ engine: "gemini:gemini-2.5-flash", fluency: 72, grammar: 66, isMock: false });
    expect(r.fixes[0]!.quote).toBe("I goes");
    expect(r.costMicroUsd).toBeGreaterThan(0);
  });

  it("fails on HTTP errors", async () => {
    await expect(geminiJudge(wav, "audio/wav", "p", 1, { key: "k", model: "m", fetchImpl: fakeFetch({}, 429) })).rejects.toThrow("gemini_http_429");
  });

  it("the prompt tells the judge to ignore accent and to match the mode", () => {
    const p = judgePrompt({ name: "x", instructions: "y" }, "q", "strict");
    expect(p).toMatch(/Do NOT score accent/);
    expect(p).toMatch(/Strict mode/);
    expect(judgePrompt({ name: "x", instructions: "y" }, "q", "standard")).toMatch(/Standard mode/);
  });
});

import { geminiPronunciation } from "@/lib/speech/gemini";

describe("gemini pronunciation adapter", () => {
  const pronJson = {
    accuracy: 78, prosody: 70, completeness: 90,
    issues: [
      { word: "very", target: "v", heard: "w", accuracy: 35, kind: "substitution" },
      { word: "school", target: "ə-epenthesis", accuracy: 40, kind: "insertion" },
      { word: "photo", target: "other", accuracy: 55, kind: "substitution" },
    ],
  };
  const body = { candidates: [{ content: { parts: [{ text: JSON.stringify(pronJson) }] } }] };

  it("maps the judged sounds onto the same issue shape as Azure", async () => {
    const r = await geminiPronunciation(wav, "audio/wav", "very school photo", 3, { key: "k", model: "gemini-2.5-flash", fetchImpl: fakeFetch(body) });
    expect(r).toMatchObject({ engine: "gemini-pronunciation:gemini-2.5-flash", accuracy: 78, prosody: 70, completeness: 90, isMock: false });
    expect(r.issues.map((i) => `${i.kind}:${i.target}`)).toEqual(["substitution:v", "insertion:ə-epenthesis", "substitution:accent"]);
  });

  it("fails on HTTP errors so no fake score is shown", async () => {
    await expect(geminiPronunciation(wav, "audio/wav", null, 3, { key: "k", model: "m", fetchImpl: fakeFetch({}, 500) })).rejects.toThrow("gemini_http_500");
  });

  it("with no reference text the prompt asks for judging sounds only", async () => {
    const { pronunciationPrompt } = await import("@/lib/speech/gemini");
    expect(pronunciationPrompt(null)).toMatch(/answered freely/);
    expect(pronunciationPrompt("I am")).toMatch(/I am/);
  });
});

import { providerChoice } from "@/lib/speech/pipeline";
describe("gemini pronunciation is selectable", () => {
  it("uses gemini for pronunciation when the switch and key are set", () => {
    expect(providerChoice({ SPEECH_PRONUNCIATION_PROVIDER: "gemini", GEMINI_API_KEY: "g" }).pronunciation).toBe("gemini");
    expect(providerChoice({ SPEECH_PRONUNCIATION_PROVIDER: "gemini" }).pronunciation).toBe("mock");
  });
});

import { toGeminiContents } from "@/lib/assistant/format";
describe("assistant chat format for Gemini", () => {
  it("renames assistant turns to model turns and keeps order", () => {
    expect(toGeminiContents([{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }])).toEqual([
      { role: "user", parts: [{ text: "hi" }] },
      { role: "model", parts: [{ text: "hello" }] },
    ]);
  });
});

describe("per-word statuses", () => {
  it("gemini pronunciation returns each word with its status", async () => {
    const body = { candidates: [{ content: { parts: [{ text: JSON.stringify({ accuracy: 80, prosody: 70, completeness: 100, words: [{ word: "very", status: "bad" }, { word: "school", status: "good" }], issues: [] }) }] } }] };
    const r = await geminiPronunciation(wav, "audio/wav", "very school", 2, { key: "k", model: "m", fetchImpl: fakeFetch(body) });
    expect(r.words).toEqual([{ word: "very", status: "bad" }, { word: "school", status: "good" }]);
  });
  it("mock pronunciation gives one status per reference word", () => {
    const r = mockPronunciation(wav, "I am going home");
    expect(r.words?.map((w) => w.word)).toEqual(["I", "am", "going", "home"]);
    expect(r.words?.every((w) => ["good", "average", "bad", "omitted"].includes(w.status))).toBe(true);
  });
});
