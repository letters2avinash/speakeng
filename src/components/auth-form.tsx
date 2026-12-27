"use client";

import { useActionState, useState } from "react";
import { signInAction, signUpAction, type FormState } from "@/app/auth/actions";
import { LOCALES } from "@/lib/i18n/locales";

const initial: FormState = undefined;

export function AuthForm({ mode, next, guardianNotice }: { mode: "sign-in" | "sign-up"; next: string; guardianNotice?: boolean }) {
  const action = mode === "sign-in" ? signInAction : signUpAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const [age, setAge] = useState<number | "">("");
  const isMinor = typeof age === "number" && age >= 13 && age < 18;
  const underAge = typeof age === "number" && age < 13;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {guardianNotice && (
        <p role="status" className="rounded-lg bg-accent-100 p-3 text-sm text-ink-900">
          Check your guardian&apos;s inbox. Your account activates after they confirm consent.
        </p>
      )}
      {state?.error && <p role="alert" className="rounded-lg bg-danger-100 p-3 text-sm text-danger-600">{state.error}</p>}
      {state?.info && <p role="status" className="rounded-lg bg-brand-50 p-3 text-sm">{state.info}</p>}

      {mode === "sign-up" && (
        <>
          <Field label="Your name" name="fullName" autoComplete="name" error={state?.fieldErrors?.fullName} />
          <label className="block text-sm">
            <span className="font-medium">How old are you?</span>
            <input
              name="age"
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              required
              value={age}
              onChange={(e) => setAge(e.target.value === "" ? "" : Number(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5"
              aria-describedby="age-help"
            />
            <span id="age-help" className="mt-1 block text-xs text-ink-500">
              We use your age to set privacy protections. Learners under 18 need a parent or guardian&apos;s consent.
            </span>
            {state?.fieldErrors?.age && <span className="text-xs text-danger-600">{state.fieldErrors.age}</span>}
          </label>
          {underAge && <p className="text-sm text-danger-600">SpeakEng is for learners aged 13 and above.</p>}
          {isMinor && (
            <Field label="Parent or guardian email" name="guardianEmail" type="email" error={state?.fieldErrors?.guardianEmail} />
          )}
          <label className="block text-sm">
            <span className="font-medium">Vernacular language shown with English (optional)</span>
            <select name="preferredVernacular" defaultValue="" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
              <option value="">None for now</option>
              {LOCALES.filter((l) => l.code !== "en").map((l) => (
                <option key={l.code} value={l.code}>{l.label} ({l.native})</option>
              ))}
            </select>
          </label>
        </>
      )}

      <Field label="Email" name="email" type="email" autoComplete="email" error={state?.fieldErrors?.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        error={state?.fieldErrors?.password}
      />

      {mode === "sign-up" && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="acceptTerms" className="mt-1 h-5 w-5" />
          <span>
            I agree to the <a className="underline" href="/legal/terms">Terms</a> and{" "}
            <a className="underline" href="/legal/privacy">Privacy policy</a>.
          </span>
        </label>
      )}

      <button
        type="submit"
        disabled={pending || underAge}
        className="min-h-12 w-full rounded-xl bg-ink-950 px-4 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}

function Field({ label, name, type = "text", autoComplete, error }: { label: string; name: string; type?: string; autoComplete?: string; error?: string }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5"
        aria-invalid={!!error}
      />
      {error && <span className="text-xs text-danger-600">{error}</span>}
    </label>
  );
}
