"use client";

import { useState, useTransition } from "react";
import { scoreFeedbackAction } from "@/app/speak/feedback-actions";

const OPTIONS = [
  { key: "accurate", label: "Accurate" },
  { key: "too_high", label: "Too high" },
  { key: "too_low", label: "Too low" },
] as const;

/** "Is this score accurate?" Saved so we can see where scoring is off. */
export function ScoreFeedback({ attemptId }: { attemptId: string }) {
  const [choice, setChoice] = useState<(typeof OPTIONS)[number]["key"] | null>(null);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <div className="rounded-2xl bg-ink-50 p-4">
      <p className="font-semibold">Is this score accurate?</p>
      {choice ? (
        <p className="mt-2 text-sm text-success-600">Thanks. Your answer helps us improve scoring.</p>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {OPTIONS.map((o) => (
            <button
              key={o.key}
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const ok = await scoreFeedbackAction(attemptId, o.key);
                  if (ok) setChoice(o.key);
                  else setFailed(true);
                })
              }
              className="min-h-11 rounded-xl border-2 border-ink-300 bg-white px-2 text-sm font-semibold hover:border-brand-600 disabled:opacity-60"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {failed && <p role="alert" className="mt-2 text-sm text-danger-600">We could not save that. Please try again.</p>}
    </div>
  );
}
