"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type MenuItem = { href: string; label: string; webOnly?: boolean };

/**
 * One menu for the whole site, opened from a hamburger button on phones and computers.
 * Closes on a choice, an outside tap, or Escape.
 */
export function SiteMenu({ items, topics, speakHref, topicsLabel }: { items: MenuItem[]; topics: { slug: string; name: string }[]; speakHref: string; topicsLabel: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink-300 hover:border-ink-950"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-50 bg-ink-950/40" onClick={() => setOpen(false)} aria-hidden="true">
          <aside
            role="dialog"
            aria-label="Menu"
            className="absolute right-0 top-0 flex h-full w-72 max-w-[85vw] flex-col gap-1 overflow-y-auto bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold">Menu</span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink-300 text-xl leading-none">×</button>
            </div>
            {items.map((i) => (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)} data-web-only={i.webOnly ? "" : undefined} className="flex h-11 items-center rounded-lg px-3 text-base font-semibold hover:bg-ink-50">
                {i.label}
              </Link>
            ))}
            {topics.length > 0 && (
              <div className="mt-3 border-t border-ink-200 pt-3">
                <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-ink-500">{topicsLabel}</p>
                <Link href={speakHref} onClick={() => setOpen(false)} className="flex h-10 items-center rounded-lg px-3 text-sm font-semibold hover:bg-ink-50">All topics</Link>
                {topics.map((t) => (
                  <Link key={t.slug} href={`/speak/${t.slug}`} onClick={() => setOpen(false)} className="flex h-10 items-center rounded-lg px-3 text-sm hover:bg-ink-50">
                    {t.name}
                  </Link>
                ))}
              </div>
            )}
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}
