import { requireProfile } from "@/lib/auth/session";
import { AccountForm } from "./account-form";
import { minorFeatureSet } from "@/lib/safety/age";
import { deleteAccountAction } from "./actions";
import { LOCALES } from "@/lib/i18n/locales";
import { SpeakingHistory } from "./speaking-history";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const me = await requireProfile("/account");
  const features = minorFeatureSet(me.consent_status === "verified");
  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Your account</h1>
      {me.is_minor && (
        <div className="mt-4 rounded-xl bg-accent-100 p-4 text-sm text-ink-900">
          <p className="font-semibold">Learner under 18</p>
          <p className="mt-1">
            {me.consent_status === "verified"
              ? "Your guardian has confirmed consent. Your profile stays private and your posts go to friends only."
              : "Your guardian has not confirmed consent yet. You can learn and practise speaking. Community and live features open after consent."}
          </p>
          <ul className="mt-2 list-disc pl-5">
            <li>Learn and Speaking lab: {features.speak ? "on" : "off"}</li>
            <li>Community and messages: {features.post ? "on" : "off"}</li>
          </ul>
        </div>
      )}
      <div className="mt-6">
        <AccountForm
          defaults={{
            displayName: me.display_name,
            handle: me.handle ?? "",
            bio: me.bio ?? "",
            preferredVernacular: me.preferred_vernacular ?? "",
            visibility: me.visibility,
          }}
          isMinor={me.is_minor}
          languages={LOCALES.filter((l) => l.code !== "en").map((l) => ({ code: l.code, label: `${l.label} (${l.native})` }))}
        />
      </div>
      <SpeakingHistory userId={me.id} isMinor={me.is_minor} isPublic={me.speaking_public} />
      <section className="mt-12 border-t border-ink-200 pt-8">
        <h2 className="font-semibold">Your data</h2>
        <p className="mt-2 text-sm text-ink-700">Download a copy of your profile, scores, progress, posts and messages as a file.</p>
        <a href="/api/account/export" className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-ink-950 px-4 text-sm font-semibold">Download my data (JSON)</a>
      </section>
      <section className="mt-12 border-t border-ink-200 pt-8">
        <h2 className="font-semibold">Delete account</h2>
        <p className="mt-2 text-sm text-ink-700">
          This removes your login, anonymises your profile and removes your posts and messages. It cannot be undone.
        </p>
        <form action={deleteAccountAction} className="mt-4">
          <button className="rounded-lg border border-danger-600 px-4 py-2 text-sm font-semibold text-danger-600">Delete my account</button>
        </form>
      </section>
    </section>
  );
}
