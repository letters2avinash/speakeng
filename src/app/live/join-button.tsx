"use client";

import { useState, useTransition } from "react";
import { joinWebinarAction } from "./zoom-actions";

/** Shows the join link for approved learners. The server checks approval and the time window each time. */
export function JoinButton({ webinarId }: { webinarId: string }) {
  const [pending, start] = useTransition();
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  return (
    <div>
      {joinUrl ? (
        <a href={joinUrl} target="_blank" rel="noopener" className="inline-flex min-h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white">Join on Zoom</a>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => {
            const r = await joinWebinarAction(webinarId);
            if (r.ok && r.joinUrl) setJoinUrl(r.joinUrl);
            else if (!r.ok) setMsg(r.message);
          })}
          className="min-h-9 rounded-lg border border-ink-950 px-4 text-sm font-semibold disabled:opacity-50"
        >
          {pending ? "Checking..." : "Join session"}
        </button>
      )}
      {msg && <p role="status" className="mt-2 text-sm text-ink-700">{msg}</p>}
    </div>
  );
}
