"use client";

import { useEffect, useRef, useState } from "react";
import { completeChapterAction, saveMarkAction } from "@/app/reading/actions";
import { DEFAULT_WPM, WPM_STEP, WPM_MAX, WPM_MIN, clampWpm, pxPerSecond } from "@/lib/reading/scroll";

const BTN = "flex h-11 w-full items-center justify-center rounded-xl border-2 px-4 text-sm font-semibold sm:w-36";

/** Lines scroll upward at the chosen speed and stop at the last line. Progress and the page mark are saved. */
export function Reader({
  novelSlug,
  chapterNo,
  paragraphs,
  words,
  startPx,
  nextHref,
}: {
  novelSlug: string;
  chapterNo: number;
  paragraphs: string[];
  words: number;
  startPx: number;
  nextHref: string | null;
}) {
  const [wpm, setWpm] = useState(DEFAULT_WPM);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const posRef = useRef(startPx);

  // Start where the learner left off (the page mark).
  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = startPx;
    posRef.current = startPx;
  }, [startPx]);

  // Scroll at the chosen speed.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const box = boxRef.current;
      if (!box) return;
      posRef.current += pxPerSecond(wpm) * 0.1;
      box.scrollTop = posRef.current;
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
        setRunning(false);
        setDone(true);
        void completeChapterAction(novelSlug, chapterNo, words, wpm);
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, wpm, novelSlug, chapterNo, words]);

  // Save the page mark every few seconds, and when leaving.
  useEffect(() => {
    const save = () => void saveMarkAction(novelSlug, chapterNo, posRef.current);
    const id = setInterval(save, 5000);
    window.addEventListener("pagehide", save);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [novelSlug, chapterNo]);

  return (
    <div className="space-y-4">
      <div ref={boxRef} className="h-[60vh] overflow-hidden rounded-2xl bg-white p-6 font-serif text-lg leading-8" aria-live="off">
        {paragraphs.map((p, i) => (
          <p key={i} className="mb-4">{p}</p>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="grid w-full grid-cols-3 gap-3 sm:flex sm:w-auto">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`${BTN} border-danger-600 bg-danger-600 text-white`}
          >
            {running ? "Pause" : "Start"}
          </button>
          <button
            type="button"
            onClick={() => setWpm((w) => clampWpm(w - WPM_STEP))}
            disabled={wpm <= WPM_MIN}
            className={`${BTN} border-ink-300 bg-white text-ink-900 disabled:opacity-40`}
          >
            Slower
          </button>
          <button
            type="button"
            onClick={() => setWpm((w) => clampWpm(w + WPM_STEP))}
            disabled={wpm >= WPM_MAX}
            className={`${BTN} border-ink-300 bg-white text-ink-900 disabled:opacity-40`}
          >
            Faster
          </button>
        </div>
        <p className="text-sm font-semibold text-ink-700" aria-live="polite">{wpm} words per minute</p>
      </div>

      {done && (
        <div className="rounded-2xl bg-success-100 p-4 text-sm">
          <p className="font-semibold">Chapter complete.</p>
          {nextHref ? (
            <a href={nextHref} className="mt-2 inline-block font-semibold underline">Next chapter</a>
          ) : (
            <p className="mt-1">You have finished this novel. Choose another one.</p>
          )}
        </div>
      )}
    </div>
  );
}
