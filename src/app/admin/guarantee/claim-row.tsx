"use client";

import { useState, useTransition } from "react";
import { decideGuaranteeAction } from "../actions";

export function ClaimRow({ id, status, name, handle, evidence, at }: { id: string; status: string; name: string; handle: string | null; evidence: Record<string, unknown>; at: string }) {
  const [current, setCurrent] = useState(status);
  const [pending, start] = useTransition();
  return (
    <li className="rounded-2xl border border-ink-200 p-4 text-sm">
      <p className="font-semibold">{name}{handle ? ` (@${handle})` : ""} · {current}</p>
      <p className="text-xs text-ink-500">Filed {new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
      <p className="mt-1 text-ink-700">Weekly practice days: {JSON.stringify(evidence.weekly_practice_days)} · Score start {String(evidence.start_avg)} → end {String(evidence.end_avg)}</p>
      {current === "pending" && (
        <div className="mt-3 flex gap-2">
          <button disabled={pending} onClick={() => start(async () => { const r = await decideGuaranteeAction(id, true); if (r.ok) setCurrent("approved"); })} className="min-h-9 rounded-lg bg-ink-950 px-3 text-xs font-semibold text-white">Approve free month</button>
          <button disabled={pending} onClick={() => start(async () => { const r = await decideGuaranteeAction(id, false); if (r.ok) setCurrent("rejected"); })} className="min-h-9 rounded-lg border border-ink-950 px-3 text-xs font-semibold">Reject</button>
        </div>
      )}
    </li>
  );
}
