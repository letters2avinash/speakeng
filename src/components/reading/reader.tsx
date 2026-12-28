"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { completeChapterAction, completeNewsAction, saveMarkAction } from "@/app/reading/actions";
import { DEFAULT_WPM, WPM_STEP, WPM_MAX, WPM_MIN, clampWpm, pxPerSecond } from "@/lib/reading/scroll";

/** One size for every button on the reader, so the bottom bar is even. */
const BTN = "flex h-11 min-w-[7.5rem] flex-1 items-center justify-center rounded-xl border-2 px-4 text-sm font-semibold sm:flex-none";
const BTN_DARK = `${BTN} border-ink-950 bg-ink-950 text-white hover:bg-ink-800`;
const BTN_LIGHT = `${BTN} border-ink-300 bg-white text-ink-900 hover:border-ink-950 disabled:opacity-40`;

type Nav = { href: string; label: string } | null;

/**
 * Text rises from below the window and keeps moving until its last line has left the top.
 * Progress is saved as the distance travelled, so the page mark works on any screen size.
 */
export function Reader({
  novelSlug,
  chapterNo,
  paragraphs,
  words,
  startTravel,
  prev,
  next,
  novelHref,
  newsId,
}: {
  novelSlug: string;
  chapterNo: number;
  paragraphs: string[];
  words: number;
  startTravel: number;
  prev: Nav;
  next: Nav;
  novelHref: string;
  /** Set for a news story or editorial: no page mark, and the read is recorded as news. */
  newsId?: string;
}) {
  const [wpm, setWpm] = useState(DEFAULT_WPM);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [y, setY] = useState(0);
  const windowRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const travelRef = useRef(startTravel);
  const pxPerSecRef = useRef(0);
  const doneRef = useRef(false);

  // Measure the text once: line height and words per line on this screen.
  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const lines = Math.max(1, text.offsetHeight / lineHeight(text));
    const wordsPerLine = words / lines;
    pxPerSecRef.current = pxPerSecond(wpm, lineHeight(text), wordsPerLine);
    setY((windowRef.current?.clientHeight ?? 0) - travelRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const lines = Math.max(1, text.offsetHeight / lineHeight(text));
    pxPerSecRef.current = pxPerSecond(wpm, lineHeight(text), words / lines);
  }, [wpm, words]);

  // Move the text. Stop when the last line has gone past the top.
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      travelRef.current += pxPerSecRef.current * dt;
      const win = windowRef.current?.clientHeight ?? 0;
      const content = textRef.current?.offsetHeight ?? 0;
      const finished = travelRef.current >= win + content;
      setY(win - travelRef.current);
      if (finished && !doneRef.current) {
        doneRef.current = true;
        setRunning(false);
        setDone(true);
        if (newsId) void completeNewsAction(newsId, words, wpm);
        else void completeChapterAction(novelSlug, chapterNo, words, wpm);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, wpm, novelSlug, chapterNo, words, newsId]);

  // Save the page mark every 5 seconds and when the learner leaves.
  useEffect(() => {
    if (newsId) return;
    const save = () => void saveMarkAction(novelSlug, chapterNo, travelRef.current);
    const id = setInterval(save, 5000);
    window.addEventListener("pagehide", save);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [novelSlug, chapterNo, newsId]);

  return (
    <div className="flex flex-col gap-3">
      <div ref={windowRef} className="relative h-[58vh] overflow-hidden rounded-2xl bg-white" aria-live="off">
        <div
          ref={textRef}
          className="absolute inset-x-0 top-0 px-6 font-serif text-lg leading-8 text-ink-900"
          style={{ transform: `translateY(${y}px)` }}
        >
          {paragraphs.map((p, i) => (
            <p key={i} className="mb-4">{p}</p>
          ))}
        </div>
      </div>

      {/* Controls stay at the bottom while the text moves. */}
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-ink-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {prev ? (
            <Link href={prev.href} className={BTN_LIGHT}>← {prev.label}</Link>
          ) : (
            <span className={`${BTN_LIGHT} cursor-not-allowed`} aria-disabled="true">← Previous</span>
          )}
          <button type="button" onClick={() => setWpm((w) => clampWpm(w - WPM_STEP))} disabled={wpm <= WPM_MIN} className={BTN_LIGHT} aria-label="Slower by 5 words per minute">−5</button>
          <span className="flex h-11 min-w-[9rem] items-center justify-center rounded-xl bg-ink-50 px-4 text-sm font-bold tabular-nums" aria-live="polite">
            {wpm} wpm
          </span>
          <button type="button" onClick={() => setWpm((w) => clampWpm(w + WPM_STEP))} disabled={wpm >= WPM_MAX} className={BTN_LIGHT} aria-label="Faster by 5 words per minute">+5</button>
          <button
            type="button"
            onClick={() => {
              if (doneRef.current) return;
              setRunning((r) => !r);
            }}
            className={BTN_DARK}
          >
            {running ? "Pause" : "Start"}
          </button>
          {next ? (
            <Link href={next.href} className={BTN_LIGHT}>{next.label} →</Link>
          ) : (
            <span className={`${BTN_LIGHT} cursor-not-allowed`} aria-disabled="true">Next →</span>
          )}
        </div>
        <div className="mt-2 flex justify-center">
          <Link href={novelHref} className={`${BTN_LIGHT} min-w-0 px-6`}>All chapters</Link>
        </div>
        {done && (
          <p className="mt-2 text-center text-sm font-semibold text-success-600">Chapter complete. Choose Next to carry on.</p>
        )}
      </div>
    </div>
  );
}

function lineHeight(el: HTMLElement): number {
  const lh = parseFloat(getComputedStyle(el).lineHeight);
  return Number.isFinite(lh) && lh > 0 ? lh : 32;
}
