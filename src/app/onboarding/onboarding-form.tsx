"use client";

import { useActionState, useState } from "react";
import { completeOnboardingAction, type OnboardingState } from "./actions";

export function OnboardingForm({ defaultName, languages }: { defaultName: string; languages: { code: string; label: string }[] }) {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboardingAction, undefined);
  const [age, setAge] = useState<number | "">("");
  const isMinor = typeof age === "number" && age >= 13 && age < 18;
  const underAge = typeof age === "number" && age < 13;
  return (
    <form action={action} className="space-y-4">
      {state?.error && <p role="alert" className="rounded-lg bg-danger-100 p-3 text-sm text-danger-600">{state.error}</p>}
      <label className="block text-sm"><span className="font-medium">Your name</span>
        <input name="fullName" required defaultValue={defaultName} maxLength={60} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      <label className="block text-sm"><span className="font-medium">How old are you?</span>
        <input name="age" type="number" min={0} max={120} required value={age} onChange={(e) => setAge(e.target.value === "" ? "" : Number(e.target.value))} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      {underAge && <p className="text-sm text-danger-600">SpeakEng is for learners aged 13 and above.</p>}
      {isMinor && (
        <label className="block text-sm"><span className="font-medium">Parent or guardian email</span>
          <input name="guardianEmail" type="email" required className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
        </label>
      )}
      <label className="block text-sm"><span className="font-medium">Vernacular language shown with English (optional)</span>
        <select name="preferredVernacular" defaultValue="" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
          <option value="">None for now</option>
          {languages.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <p className="text-sm text-ink-700">
          Your speaking scores are shown on the website, anonymously, so other learners can compare. Your name and photo are not shown, and your audio is shared only when you choose to share it.
        </p>
        <input type="checkbox" name="acceptTerms" className="mt-1 h-5 w-5" />
        <span>I agree to the <a className="underline" href="/legal/terms">Terms</a> and <a className="underline" href="/legal/privacy">Privacy policy</a>.</span>
      </label>
      <button disabled={pending || underAge} className="min-h-10 w-full rounded-xl bg-ink-950 px-4 py-3 font-semibold text-white disabled:opacity-60">{pending ? "Please wait…" : "Finish"}</button>
    </form>
  );
}
