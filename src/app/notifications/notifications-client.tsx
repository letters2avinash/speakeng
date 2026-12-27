"use client";

import { useTransition, useState } from "react";
import { respondFriendAction } from "@/app/community/actions";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function FriendRequestRow({ id, name }: { id: string; name: string }) {
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) return <li className="text-sm text-ink-700">{name}: {done}</li>;
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 p-3 text-sm">
      <span><span className="font-semibold">{name}</span> wants to connect</span>
      <span className="flex gap-2">
        <button disabled={pending} onClick={() => start(async () => { const r = await respondFriendAction(id, true); setDone(r.ok ? "friends now" : "could not accept"); })} className="min-h-11 rounded-lg bg-ink-950 px-3 font-semibold text-white">Accept</button>
        <button disabled={pending} onClick={() => start(async () => { await respondFriendAction(id, false); setDone("declined"); })} className="min-h-11 rounded-lg border border-ink-950 px-3">Decline</button>
      </span>
    </li>
  );
}

/** Marks visible notifications as read when the page opens. */
export function MarkRead({ ids }: { ids: string[] }) {
  const [done, setDone] = useState(ids.length === 0);
  if (done) return null;
  return (
    <button
      type="button"
      className="text-sm underline"
      onClick={async () => {
        const supabase = createBrowserSupabase();
        await supabase.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
        setDone(true);
      }}
    >
      Mark all as read
    </button>
  );
}
