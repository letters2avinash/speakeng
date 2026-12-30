"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { checkFillAction, type FillResult } from "@/app/fill/actions";

const NAV = "flex h-11 items-center justify-center rounded-xl border-2 px-4 text-sm font-semibold";

type Props = {
  kind: "dropdown" | "drag";
  exerciseId: string;
  passage: string;
  blankCount: number;
  options: string[] | string[][];
  prevHref: string;
  nextHref: string;
};

export function FillBoard({ kind, exerciseId, passage, blankCount, options, prevHref, nextHref }: Props) {
  // Odd parts of the split are gap numbers, even parts are text.
  const parts = useMemo(() => passage.split(/\[\[(\d+)\]\]/), [passage]);
  const [answers, setAnswers] = useState<string[]>(() => Array(blankCount).fill(""));
  const [picked, setPicked] = useState<string | null>(null); // touch: a word chosen from the bank
  const [dragFrom, setDragFrom] = useState<number | null>(null); // drag: gap a word was lifted from (null = bank)
  const [result, setResult] = useState<Extract<FillResult, { ok: true }> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const bank = kind === "drag" ? (options as string[]).filter((w) => !answers.includes(w)) : [];
  const complete = answers.every((a) => a !== "");

  function place(slot: number, word: string) {
    setAnswers((prev) => {
      const next = [...prev];
      if (dragFrom !== null && dragFrom !== slot) next[dragFrom] = "";
      next[slot] = word;
      return next;
    });
    setDragFrom(null);
    setPicked(null);
  }

  function tapGap(slot: number) {
    if (result) return;
    if (picked) return place(slot, picked);
    if (answers[slot]) setAnswers((prev) => prev.map((a, i) => (i === slot ? "" : a)));
  }

  async function check() {
    setBusy(true);
    setError("");
    const r = await checkFillAction(exerciseId, answers);
    setBusy(false);
    if (!r.ok) return setError(r.error === "SIGN_IN" ? "Please sign in to save your score." : "Something went wrong. Try again.");
    setResult(r);
  }

  function gapClass(slot: number) {
    const base = "mx-1 inline-flex min-h-[2.25rem] min-w-[5.5rem] items-center justify-center rounded-lg border-2 px-2 align-middle text-sm font-semibold";
    if (!result) return `${base} ${answers[slot] ? "border-brand-500 bg-brand-50" : "border-dashed border-ink-400 bg-white"}`;
    return `${base} ${result.results[slot] ? "border-green-600 bg-green-50 text-green-900" : "border-red-600 bg-red-50 text-red-900"}`;
  }

  function renderPassage() {
    return parts.map((part, i) => {
      if (i % 2 === 0) return <span key={i}>{part}</span>;
      const slot = Number(part) - 1;
      if (kind === "dropdown") {
        const choices = (options as string[][])[slot] ?? [];
        return (
          <select
            key={i}
            aria-label={`Gap ${slot + 1}`}
            value={answers[slot]}
            disabled={!!result}
            onChange={(e) => setAnswers((prev) => prev.map((a, j) => (j === slot ? e.target.value : a)))}
            className={`${gapClass(slot)} mx-1 cursor-pointer bg-white`}
          >
            <option value="">Choose</option>
            {choices.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        );
      }
      return (
        <span
          key={i}
          role="button"
          tabIndex={0}
          aria-label={`Gap ${slot + 1}${answers[slot] ? `: ${answers[slot]}` : ""}`}
          draggable={!!answers[slot] && !result}
          onDragStart={(e) => {
            setDragFrom(slot);
            e.dataTransfer.setData("text/plain", answers[slot]);
          }}
          onDragOver={(e) => !result && e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (result) return;
            const word = e.dataTransfer.getData("text/plain");
            if (word) place(slot, word);
          }}
          onClick={() => tapGap(slot)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") tapGap(slot);
          }}
          className={`${gapClass(slot)} cursor-pointer select-none`}
        >
          {answers[slot] || slot + 1}
        </span>
      );
    });
  }

  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6">
      <p className="text-base leading-9 text-ink-900 sm:text-lg">{renderPassage()}</p>

      {kind === "drag" && !result && (
        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Word bank</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {bank.map((w) => (
              <button
                key={w}
                type="button"
                draggable
                onDragStart={(e) => {
                  setDragFrom(null);
                  e.dataTransfer.setData("text/plain", w);
                }}
                onClick={() => setPicked(picked === w ? null : w)}
                className={`${NAV} min-h-[2.75rem] ${picked === w ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300 bg-white text-ink-900 hover:border-ink-950"}`}
              >
                {w}
              </button>
            ))}
          </div>
          {picked && <p className="mt-2 text-xs text-ink-600">Now tap a gap to place &ldquo;{picked}&rdquo;.</p>}
        </div>
      )}

      {result && (
        <div className="mt-6 rounded-xl bg-ink-50 p-4" role="status">
          <p className="text-lg font-bold">{result.score} of {result.total} correct</p>
          <ul className="mt-2 space-y-1 text-sm">
            {result.answers.map((a, i) => (
              <li key={i} className={result.results[i] ? "text-green-900" : "text-red-900"}>
                Gap {i + 1}: {result.results[i] ? "correct" : <>your answer was &ldquo;{answers[i] || "blank"}&rdquo;, the answer is <strong>{a}</strong></>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        {!result ? (
          <button type="button" onClick={check} disabled={!complete || busy} className={`${NAV} border-ink-950 bg-ink-950 text-white disabled:opacity-40`}>
            {busy ? "Checking..." : "Check answers"}
          </button>
        ) : (
          <button type="button" onClick={() => { setResult(null); setAnswers(Array(blankCount).fill("")); }} className={`${NAV} border-ink-300 bg-white text-ink-900`}>
            Try again
          </button>
        )}
        <Link href={prevHref} className={`${NAV} border-ink-300 bg-white text-ink-900 hover:border-ink-950`}>Previous</Link>
        <Link href={nextHref} className={`${NAV} border-ink-300 bg-white text-ink-900 hover:border-ink-950`}>Next</Link>
      </div>
    </div>
  );
}
