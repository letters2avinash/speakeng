"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** Header dropdown for the speaking topics. Closes on an outside click, Escape, or after a choice. */
export function SpeakMenu({ label, topics }: { label: string; topics: { slug: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="cursor-pointer hover:text-ink-950"
      >
        {label} <span aria-hidden="true" className="text-xs">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-3 w-56 rounded-xl border border-ink-200 bg-white p-2 shadow-lg">
          <Link href="/speak" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 font-bold text-ink-950 hover:bg-ink-50">
            All topics
          </Link>
          {topics.map((tp) => (
            <Link
              key={tp.slug}
              href={`/speak/${tp.slug}`}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 font-bold text-ink-800 hover:bg-ink-50"
            >
              {tp.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
