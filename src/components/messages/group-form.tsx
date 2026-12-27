"use client";

import { useActionState } from "react";
import { createGroupAction, type GroupState } from "@/app/messages/actions";

export function GroupForm() {
  const [state, action, pending] = useActionState<GroupState, FormData>(createGroupAction, undefined);
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-ink-200 p-4">
      <h2 className="font-semibold">New group chat</h2>
      <p className="text-xs text-ink-500">Up to 11 others, by handle. You can only add learners you can message.</p>
      {state && <p role={state.ok ? "status" : "alert"} className="text-sm">{state.message}</p>}
      <input name="title" required maxLength={60} placeholder="Group name" className="block w-full rounded-lg border border-ink-200 px-3 py-2.5 text-sm" />
      <input name="handles" required placeholder="handle1, handle2" className="block w-full rounded-lg border border-ink-200 px-3 py-2.5 text-sm" />
      <button disabled={pending} className="min-h-11 w-full rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white disabled:opacity-60">Create group</button>
    </form>
  );
}
