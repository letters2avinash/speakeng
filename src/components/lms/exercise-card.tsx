"use client";

import { useState, useTransition } from "react";
import { gradeExerciseAction } from "@/app/learn/actions";

export type ExerciseView = { id: string; kind: string; prompt: string; options: string[]; explanation: string };

/** Multiple-choice exercise. The choice index is sent to the server, which checks it against the hidden key. */
export function ExerciseCard({ exercise, index }: { exercise: ExerciseView; index: number }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <article className="rounded-2xl border border-ink-200 p-4">
      <h3 className="font-semibold">
        {index + 1}. {exercise.prompt}
      </h3>
      <fieldset className="mt-3 space-y-2">
        <legend className="sr-only">Choose an answer</legend>
        {exercise.options.map((opt, i) => (
          <label key={i} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-ink-200 px-3 py-2 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
            <input type="radio" name={`ex-${exercise.id}`} value={i} checked={choice === i} onChange={() => setChoice(i)} className="h-4 w-4" />
            <span>{opt}</span>
          </label>
        ))}
      </fieldset>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          disabled={choice === null || pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await gradeExerciseAction(exercise.id, choice);
              if (r.ok) setResult(r.data ?? null);
              else setError(r.error);
            })
          }
          className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Check answer
        </button>
        {result && (
          <p role="status" className={result.correct ? "text-success-600" : "text-danger-600"}>
            {result.correct ? "Correct." : "Not quite. Try again."}
          </p>
        )}
        {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      </div>
      {result && !result.correct && <p className="mt-2 text-sm text-ink-700">{exercise.explanation}</p>}
      {result?.correct && exercise.explanation && <p className="mt-2 text-sm text-ink-700">{exercise.explanation}</p>}
    </article>
  );
}
