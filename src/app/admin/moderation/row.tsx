"use client";

import { useState, useTransition } from "react";
import { moderateAction } from "./actions";

type Row = { id: string; target_type: "post" | "comment" | "profile" | "message"; target_id: string; reason: string; details: string; reporter_id: string | null; created_at: string; preview: string };

export function ModerationRow({ row }: { row: Row }) {
  const [done, setDone] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  if (done) return <li className="rounded-xl bg-ink-50 p-4 text-sm">Report {done}.</li>;
  const act = (action: "hide" | "restore" | "delete" | "warn" | "dismiss") =>
    start(async () => {
      const r = await moderateAction({ reportId: row.id, targetType: row.target_type, targetId: row.target_id, action, note });
      if (r.ok) setDone(action === "dismiss" ? "dismissed" : `${action}d`);
    });
  return (
    <li className="rounded-2xl border border-ink-200 p-4">
      <p className="text-xs uppercase tracking-wide text-brand-600">{row.target_type} · {row.reason.replace("_", " ")} · {row.reporter_id ? "user report" : "automatic filter"}</p>
      <blockquote className="mt-2 whitespace-pre-line rounded-lg bg-ink-50 p-3 text-sm">{row.preview || "(content removed)"}</blockquote>
      {row.details && <p className="mt-2 text-sm text-ink-700">Reporter says: {row.details}</p>}
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note for the record (optional)" rows={2} className="mt-3 block w-full rounded-lg border border-ink-200 p-2 text-sm" />
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <button disabled={pending} onClick={() => act("hide")} className="min-h-11 rounded-lg bg-ink-950 px-3 font-semibold text-white">Hide</button>
        <button disabled={pending} onClick={() => act("delete")} className="min-h-11 rounded-lg border border-danger-600 px-3 font-semibold text-danger-600">Delete</button>
        <button disabled={pending} onClick={() => act("restore")} className="min-h-11 rounded-lg border border-ink-950 px-3">Restore</button>
        <button disabled={pending} onClick={() => act("dismiss")} className="min-h-11 rounded-lg border border-ink-200 px-3">Dismiss</button>
      </div>
    </li>
  );
}
