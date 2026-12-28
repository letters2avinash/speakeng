"use client";

import { useActionState } from "react";
import { updateProfileAction, type AccountState } from "./actions";

export function AccountForm({
  defaults,
  isMinor,
  languages,
}: {
  defaults: { displayName: string; handle: string; bio: string; preferredVernacular: string; visibility: string };
  isMinor: boolean;
  languages: { code: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(updateProfileAction, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <p role="alert" className="rounded-lg bg-danger-100 p-3 text-sm text-danger-600">{state.error}</p>}
      {state?.saved && <p role="status" className="rounded-lg bg-success-100 p-3 text-sm">Saved.</p>}
      <Text name="displayName" label="Display name" defaultValue={defaults.displayName} required />
      <Text name="handle" label="Handle (optional)" defaultValue={defaults.handle} />
      <label className="block text-sm">
        <span className="font-medium">Bio</span>
        <textarea name="bio" defaultValue={defaults.bio} maxLength={300} rows={3} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="font-medium">Vernacular language</span>
        <select name="preferredVernacular" defaultValue={defaults.preferredVernacular} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
          <option value="">None</option>
          {languages.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        <span className="font-medium">Profile visibility</span>
        <select name="visibility" defaultValue={defaults.visibility} disabled={isMinor} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5 disabled:opacity-60">
          <option value="public">Public: anyone signed in can see my profile</option>
          <option value="private">Private: only friends can see my profile</option>
        </select>
        {isMinor && <span className="mt-1 block text-xs text-ink-500">Learners under 18 have private profiles.</span>}
      </label>
      <button disabled={pending} className="min-h-10 rounded-xl bg-ink-950 px-5 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

function Text({ name, label, defaultValue, required }: { name: string; label: string; defaultValue: string; required?: boolean }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <input name={name} defaultValue={defaultValue} required={required} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
    </label>
  );
}
