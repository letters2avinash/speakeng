"use client";

import { useState, useTransition } from "react";
import { reportAction } from "@/app/community/actions";

const REASONS = [
  ["harassment", "Harassment or bullying"],
  ["sexual_content", "Sexual or adult content"],
  ["spam", "Spam"],
  ["hate", "Hate"],
  ["self_harm", "Self-harm"],
  ["scam", "Scam or money request"],
  ["privacy", "Privacy"],
  ["other", "Something else"],
] as const;

/** Report on every post, comment, profile and message. Opens an inline form, never a silent action. */
export function ReportButton({ targetType, targetId, compact = false }: { targetType: "post" | "comment" | "profile" | "message"; targetId: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("harassment");
  const [details, setDetails] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${compact ? "" : "min-h-11 px-2"} text-ink-500 underline`}>
        Report
      </button>
    );
  }
  return (
    <form
      className="mt-2 w-full space-y-2 rounded-lg border border-ink-200 p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await reportAction({ targetType, targetId, reason, details });
          setNote(r.message ?? null);
          if (r.ok) setOpen(false);
        });
      }}
    >
      <label className="block">
        <span className="font-medium">Why are you reporting this?</span>
        <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 block w-full rounded-lg border border-ink-200 px-2 py-2">
          {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="font-medium">Details (optional)</span>
        <textarea value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} className="mt-1 block w-full rounded-lg border border-ink-200 px-2 py-2" rows={2} />
      </label>
      <div className="flex gap-2">
        <button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 font-semibold text-white">Send report</button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-3 underline">Cancel</button>
      </div>
      {note && <p role="status">{note}</p>}
    </form>
  );
}
