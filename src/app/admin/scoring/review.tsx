"use client";

import { useState, useTransition } from "react";
import { reviewScoreAction } from "../actions";

type Row = { id: string; overall: number; clarity: number; fluency: number; mock: boolean; status: string; note: string; prompt: string; seconds: number; mode: string; at: string };

export function ScoreReview({ rows }: { rows: Row[] }) {
  return (
    <ul className="mt-6 space-y-3">
      {rows.map((r) => <Item key={r.id} row={r} />)}
      {rows.length === 0 && <li className="text-ink-700">No scores yet.</li>}
    </ul>
  );
}

function Item({ row }: { row: Row }) {
  const [note, setNote] = useState(row.note);
  const [status, setStatus] = useState(row.status);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <li className="rounded-2xl border border-ink-200 p-4 text-sm">
      <p className="text-xs text-ink-500">{new Date(row.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {row.seconds}s · {row.mode}{row.mock ? " · DEMO" : ""}</p>
      <p className="mt-1 font-medium">{row.prompt.slice(0, 160)}</p>
      <p className="mt-1">Overall <strong>{row.overall}</strong> · Clarity {row.clarity} · Fluency {row.fluency} · Review: {status}</p>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="Review note" className="mt-2 block w-full rounded-lg border border-ink-200 p-2" />
      <div className="mt-2 flex flex-wrap gap-2">
        {(["flagged", "reviewed", "none"] as const).map((s) => (
          <button key={s} type="button" disabled={pending} onClick={() => start(async () => { const r = await reviewScoreAction(row.id, s, note); if (r.ok) setStatus(s); setMsg(r.ok ? "Saved." : "Could not save."); })} className="min-h-9 rounded-lg border border-ink-950 px-3 text-xs font-semibold">
            Mark {s}
          </button>
        ))}
        {msg && <span className="text-xs">{msg}</span>}
      </div>
    </li>
  );
}
