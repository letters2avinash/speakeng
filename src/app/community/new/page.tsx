import { requireProfile } from "@/lib/auth/session";
import { Composer } from "@/components/community/composer";

export const metadata = { title: "Share something" };

export default async function NewPostPage() {
  const me = await requireProfile("/community/new");
  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">Share something</h1>
      {me.is_minor && me.consent_status !== "verified" ? (
        <p className="mt-4 rounded-lg bg-accent-100 p-3 text-sm">Posting opens once your guardian confirms consent.</p>
      ) : (
        <div className="mt-6"><Composer userId={me.id} isMinor={me.is_minor} /></div>
      )}
    </section>
  );
}
