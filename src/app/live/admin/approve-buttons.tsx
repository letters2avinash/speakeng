"use client";

import { useTransition, useState } from "react";
import { setRegistrationAction } from "../zoom-actions";

export function ApproveButtons({ webinarId, userId }: { webinarId: string; userId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const run = (approved: boolean) => start(async () => {
    const r = await setRegistrationAction(webinarId, userId, approved);
    setMsg(r.ok ? (approved ? "Approved" : "Declined") : r.message);
  });
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(true)} className="h-9 rounded-lg bg-ink-950 px-3 text-xs font-semibold text-white disabled:opacity-50">Approve</button>
      <button type="button" disabled={pending} onClick={() => run(false)} className="h-9 rounded-lg border border-ink-300 px-3 text-xs font-semibold disabled:opacity-50">Decline</button>
      {msg && <span className="text-xs text-ink-700">{msg}</span>}
    </span>
  );
}
