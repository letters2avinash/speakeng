"use client";

import { useState, useTransition } from "react";
import { completeLessonAction } from "@/app/learn/actions";

export function CompleteButton({ lessonId, coursePath, completed }: { lessonId: string; coursePath: string; completed: boolean }) {
  const [done, setDone] = useState(completed);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) return <p className="font-semibold text-success-600">Completed</p>;
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await completeLessonAction(lessonId, coursePath);
            if (r.ok) setDone(true);
            else setError(r.error);
          })
        }
        className="min-h-12 rounded-xl bg-accent-500 px-5 font-semibold text-ink-950 disabled:opacity-60"
      >
        Mark as complete
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-danger-600">{error}</p>}
    </div>
  );
}
