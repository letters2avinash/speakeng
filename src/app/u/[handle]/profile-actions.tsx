"use client";

import { useState, useTransition } from "react";
import { blockAction, followAction, friendRequestAction, subscribeTeacherAction } from "@/app/community/actions";
import { ReportButton } from "@/components/report-button";

export function ProfileActions({ userId }: { userId: string }) {
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) => start(async () => setNote((await fn()).message ?? null));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => run(() => friendRequestAction(userId))} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Add friend</button>
        <button type="button" disabled={pending} onClick={() => run(() => followAction(userId, true))} className="min-h-11 rounded-lg border border-ink-950 px-4 text-sm font-semibold">Follow</button>
        <button type="button" disabled={pending} onClick={() => run(() => subscribeTeacherAction(userId, true))} className="min-h-11 rounded-lg border border-ink-950 px-4 text-sm font-semibold">Subscribe to updates</button>
        <button type="button" disabled={pending} onClick={() => run(() => blockAction(userId))} className="min-h-11 px-3 text-sm underline text-ink-700">Block</button>
      </div>
      <ReportButton targetType="profile" targetId={userId} />
      {note && <p role="status" className="text-sm">{note}</p>}
    </div>
  );
}
