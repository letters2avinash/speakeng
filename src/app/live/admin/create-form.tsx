"use client";

import { useActionState } from "react";
import { createWebinarAction } from "../zoom-actions";

export function CreateWebinarForm() {
  const [state, action, pending] = useActionState(createWebinarAction, null);
  return (
    <form action={action} className="mt-4 grid gap-3 rounded-2xl border border-ink-200 p-5 sm:grid-cols-2">
      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Title<input name="title" required className="h-11 rounded-lg border-2 border-ink-300 px-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Communication skill<input name="communication_skill" required placeholder="e.g. Presenting" className="h-11 rounded-lg border-2 border-ink-300 px-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Date and time (India)<input name="starts_at" type="datetime-local" required className="h-11 rounded-lg border-2 border-ink-300 px-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Duration (minutes)<input name="duration_minutes" type="number" min={15} max={240} defaultValue={60} className="h-11 rounded-lg border-2 border-ink-300 px-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Places (max 100)<input name="capacity" type="number" min={1} max={100} defaultValue={100} className="h-11 rounded-lg border-2 border-ink-300 px-3 font-normal" /></label>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button type="submit" disabled={pending} className="h-11 rounded-xl bg-ink-950 px-5 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Creating..." : "Create webinar and Zoom meeting"}</button>
        {state && <p role="status" className={`text-sm ${state.ok ? "text-green-800" : "text-red-700"}`}>{state.message}</p>}
      </div>
    </form>
  );
}
