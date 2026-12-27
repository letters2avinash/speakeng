import { redirect } from "next/navigation";
import { confirmGuardianConsent } from "./actions";

export const metadata = { title: "Guardian consent" };

export default async function GuardianConsentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const confirmed = sp.done === "1";
  const failed = sp.error;

  async function confirm(formData: FormData) {
    "use server";
    const result = await confirmGuardianConsent(String(formData.get("token") ?? ""));
    if (result.ok) redirect(`/auth/guardian-consent?done=1`);
    redirect(`/auth/guardian-consent?error=${result.reason}`);
  }

  if (confirmed) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Consent confirmed</h1>
        <p className="mt-3 text-ink-700">Thank you. The learner&apos;s account is now active.</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Confirm guardian consent</h1>
      <p className="mt-3 text-ink-700">
        A learner aged 13 to 17 has asked to join SpeakEng. By confirming, you agree that they may use the learning and speaking
        features, and that their profile stays private, their posts go to friends only, and no tracking or targeted ads are used.
      </p>
      {failed && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-100 p-3 text-sm text-danger-600">
          {failed === "expired" ? "This link has expired. Ask the learner to request a new one." : "This link is not valid or was already used."}
        </p>
      )}
      {token && !failed && (
        <form action={confirm} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="min-h-12 w-full rounded-xl bg-ink-950 px-4 py-3 font-semibold text-white">
            I am the parent or guardian. Confirm consent
          </button>
        </form>
      )}
    </section>
  );
}
