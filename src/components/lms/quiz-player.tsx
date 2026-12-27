"use client";

import { useState, useTransition } from "react";
import { submitQuizAction } from "@/app/learn/actions";

export type QuizQuestionView = { id: string; prompt: string; options: string[] };

/** Learner answers all questions, then the server grades the whole quiz in one call. */
export function QuizPlayer({ quizId, questions, passMarkPct, lessonPath }: { quizId: string; questions: QuizQuestionView[]; passMarkPct: number; lessonPath: string }) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [result, setResult] = useState<{ score_pct: number; passed: boolean; correct: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const complete = answers.every((a) => a !== null);

  return (
    <div className="space-y-4">
      {questions.map((q, qi) => (
        <fieldset key={q.id} className="rounded-2xl border border-ink-200 p-4">
          <legend className="px-1 font-semibold">
            {qi + 1}. {q.prompt}
          </legend>
          <div className="mt-2 space-y-2">
            {q.options.map((opt, oi) => (
              <label key={oi} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-ink-200 px-3 py-2 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                <input
                  type="radio"
                  name={`q-${q.id}`}
                  checked={answers[qi] === oi}
                  onChange={() => setAnswers((prev) => prev.map((a, i) => (i === qi ? oi : a)))}
                  className="h-4 w-4"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!complete || pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await submitQuizAction(quizId, answers as number[], lessonPath);
              if (r.ok && r.data) setResult(r.data);
              else if (!r.ok) setError(r.error);
            })
          }
          className="min-h-11 rounded-lg bg-ink-950 px-5 text-sm font-semibold text-white disabled:opacity-50"
        >
          Submit quiz
        </button>
        <span className="text-sm text-ink-500">Pass mark: {passMarkPct}%</span>
      </div>
      {result && (
        <p role="status" className={`rounded-lg p-3 text-sm ${result.passed ? "bg-success-100" : "bg-accent-100"}`}>
          You scored {result.score_pct}% ({result.correct} of {result.total}).{" "}
          {result.passed ? "Passed. You can now mark the lesson complete." : "Not yet. Review the lesson and try again."}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
    </div>
  );
}
