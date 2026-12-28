"use client";

import { useActionState } from "react";
import { createSlotAction, type SlotResult } from "./actions";

export function SlotForm() {
  const [state, action, pending] = useActionState<SlotResult | undefined, FormData>(createSlotAction, undefined);
  return (
    <form action={action} className="space-y-4 rounded-2xl border border-ink-200 p-5">
      <h2 className="font-semibold">Publish a slot</h2>
      {state && <p role={state.ok ? "status" : "alert"} className={`rounded-lg p-3 text-sm ${state.ok ? "bg-success-100" : "bg-danger-100 text-danger-600"}`}>{state.message}</p>}
      <label className="block text-sm"><span className="font-medium">Type</span>
        <select name="kind" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
          <option value="group">Group (up to 12)</option>
          <option value="personal">Personalised (up to 3)</option>
        </select>
      </label>
      <label className="block text-sm"><span className="font-medium">Skill</span>
        <input name="skill" required maxLength={80} placeholder="Confidence in interviews" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      <label className="block text-sm"><span className="font-medium">Start (IST)</span>
        <input name="startsAt" type="datetime-local" required className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      <label className="block text-sm"><span className="font-medium">Duration (minutes)</span>
        <input name="durationMinutes" type="number" min={30} max={120} defaultValue={60} required className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      <label className="block text-sm"><span className="font-medium">Google Meet link</span>
        <input name="meetUrl" type="url" placeholder="https://meet.google.com/..." className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      <button disabled={pending} className="min-h-10 rounded-xl bg-ink-950 px-5 font-semibold text-white disabled:opacity-60">{pending ? "Publishing…" : "Publish slot"}</button>
    </form>
  );
}
