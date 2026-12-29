"use client";

import { speakText } from "./speak-utils";

type Fix = { spot: string; issue: string; tip: string; severity: string };
type WordView = { word: string; status: "good" | "average" | "bad" | "omitted" | "wrong_order" };
export type FeedbackView = {
  overall: number;
  band: string;
  sub: { clarity: number; fluency: number; rhythmStress: number; grammar: number; vocabulary: number; relevance: number; confidence: number };
  fixes: Fix[];
  modelAnswer: string;
  mode: string;
  words?: WordView[] | null;
};

const WORD_STYLE: Record<WordView["status"], string> = {
  good: "text-success-600",
  average: "text-accent-500",
  bad: "text-danger-600",
  omitted: "text-danger-600 line-through",
  wrong_order: "text-danger-600 underline decoration-wavy",
};

/** Word-by-word transcript: green good, amber average, red bad, struck-through omitted. */
function WordTranscript({ words }: { words: WordView[] }) {
  return (
    <div className="mt-8">
      <h3 className="font-semibold">How each word landed</h3>
      <p className="mt-2 flex flex-wrap gap-3 text-xs text-ink-700">
        <span className="text-success-600">● good</span>
        <span className="text-accent-500">● average</span>
        <span className="text-danger-600">● hard to understand</span>
        <span className="text-danger-600 line-through">omitted</span>
      </p>
      <p className="mt-3 break-words text-base leading-loose [overflow-wrap:anywhere] sm:text-lg">
        {words.map((w, i) => (
          <span key={i} className={`mr-2 ${WORD_STYLE[w.status]}`} title={w.status.replace("_", " ")}>{w.word}</span>
        ))}
      </p>
    </div>
  );
}

const SUB_LABELS: Array<[keyof FeedbackView["sub"], string]> = [
  ["clarity", "Clarity"],
  ["fluency", "Fluency"],
  ["rhythmStress", "Rhythm and stress"],
  ["grammar", "Grammar"],
  ["vocabulary", "Vocabulary range"],
  ["relevance", "Relevance"],
  ["confidence", "Confidence"],
];

const BAND_TEXT: Record<string, string> = {
  developing: "Developing",
  competent: "Competent",
  proficient: "Proficient",
  advanced: "Advanced",
};

/** Feedback card: overall Speaking Score, sub-scores, the top fixes with exact spots, and a model answer. */
export function FeedbackCard({ result, isMock }: { result: FeedbackView; isMock: boolean }) {
  return (
    <section aria-labelledby="score-title" className="rounded-3xl border border-ink-200 bg-white p-5 shadow-sm md:p-8">
      {isMock && (
        <p role="note" className="mb-4 rounded-lg bg-accent-100 p-3 text-sm text-ink-900">
          Demo scoring is on. Scores are generated for testing and are not real assessments.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_1fr]">
        {/* The overall score: a clear block of its own. */}
        <div className="flex flex-col items-center justify-center rounded-2xl bg-brand-600 p-5 text-center text-white">
          <p id="score-title" className="text-sm font-bold uppercase tracking-wide">Speaking Score</p>
          <p className="mt-1 text-7xl font-extrabold leading-none tabular-nums" aria-label={`Speaking Score ${result.overall} out of 100`}>{result.overall}</p>
          <p className="mt-3 rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">{BAND_TEXT[result.band] ?? result.band}</p>
          <p className="mt-1 text-xs text-white/80">{result.mode === "strict" ? "Strict mode" : "Standard mode"}</p>
        </div>

        {/* The parts of the score, one tile each. */}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SUB_LABELS.map(([key, label]) => (
            <div key={key} className="rounded-xl border-2 border-ink-200 bg-white p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-ink-600">{label}</dt>
              <dd className="mt-1 text-3xl font-extrabold tabular-nums text-ink-950">{result.sub[key]}</dd>
              <span className="mt-2 block h-2 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                <span className="block h-2 rounded-full bg-brand-600" style={{ width: `${result.sub[key]}%` }} />
              </span>
            </div>
          ))}
        </dl>
      </div>

      {result.words && result.words.length > 0 && (
        <div className="mt-8 rounded-xl bg-ink-50 p-4">
          <WordTranscript words={result.words} />
        </div>
      )}

      <div className="mt-8">
        <h3 className="font-semibold">Fix these first</h3>
        {result.fixes.length === 0 ? (
          <p className="mt-2 text-sm text-ink-700">Nothing that hurts understanding. Keep going.</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {result.fixes.map((f, i) => (
              <li key={i} className="rounded-xl bg-ink-50 p-4">
                <p className="text-sm">
                  <span className="font-semibold">Spot:</span> <q className="font-medium">{f.spot}</q>
                </p>
                <p className="mt-1 text-sm">{f.issue}</p>
                <p className="mt-1 text-sm text-ink-700"><span className="font-semibold">Try:</span> {f.tip}</p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="mt-8">
        <h3 className="font-semibold">Model answer</h3>
        <p className="mt-2 whitespace-pre-line break-words text-ink-800 [overflow-wrap:anywhere]">{result.modelAnswer}</p>
        <button type="button" onClick={() => speakText(result.modelAnswer)} className="mt-3 min-h-9 rounded-lg border border-ink-950 px-4 text-sm font-semibold">
          Listen to model answer
        </button>
      </div>
    </section>
  );
}
