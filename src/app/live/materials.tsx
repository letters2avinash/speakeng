"use client";

import { useState, useTransition } from "react";
import { webinarFileLinkAction, webinarRecordingsAction } from "./files-actions";

/** Files and recordings for approved learners. Each link is created on click and expires after 10 minutes. */
export function Materials({ webinarId, files, hasRecording }: { webinarId: string; files: { id: string; name: string }[]; hasRecording: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [recordings, setRecordings] = useState<{ name: string; url: string }[] | null>(null);
  const open = (id: string) => start(async () => {
    const r = await webinarFileLinkAction(id);
    if (r.ok && r.url) window.open(r.url, "_blank", "noopener");
    else if (!r.ok) setMsg(r.message);
  });
  const loadRecordings = () => start(async () => {
    const r = await webinarRecordingsAction(webinarId);
    if (r.ok) setRecordings(r.items.length ? r.items : []);
    else setMsg(r.message);
  });
  if (files.length === 0 && !hasRecording) return null;
  return (
    <div className="mt-4 border-t border-ink-100 pt-3">
      {files.length > 0 && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Materials</p>
          <ul className="mt-1 grid gap-1">
            {files.map((f) => (
              <li key={f.id}>
                <button type="button" disabled={pending} onClick={() => open(f.id)} className="text-left text-sm underline disabled:opacity-50">{f.name}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {hasRecording && (
        <div className="mt-3">
          {recordings && recordings.length === 0 ? (
            <p className="text-sm text-ink-700">The recording is not ready yet. Check again after the session.</p>
          ) : recordings ? (
            <ul className="grid gap-1 text-sm">{recordings.map((r, i) => <li key={i}><a href={r.url} target="_blank" rel="noopener" className="underline">Watch the {r.name}</a></li>)}</ul>
          ) : (
            <button type="button" disabled={pending} onClick={loadRecordings} className="min-h-9 rounded-lg border border-ink-950 px-4 text-sm font-semibold disabled:opacity-50">Show recording</button>
          )}
        </div>
      )}
      {msg && <p role="status" className="mt-2 text-sm text-red-700">{msg}</p>}
    </div>
  );
}
