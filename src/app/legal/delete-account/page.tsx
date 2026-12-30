import Link from "next/link";
import { BRAND, CONTACT } from "@/lib/config/site";

export const metadata = { title: "Delete your account" };

/**
 * Public page for deleting a SpeakEng account. Google Play needs a web link where learners can
 * ask for deletion without the app, so this page works for signed-out visitors too.
 */
export default function DeleteAccountPage() {
  return (
    <article className="prose-speakeng mx-auto max-w-3xl space-y-4 px-4 py-10 leading-relaxed text-ink-800">
      <h1 className="text-3xl font-bold">Delete your {BRAND.name} account</h1>
      <p>{BRAND.name} is a product of {BRAND.parentCompany}. You can delete your account and its data at any time, from the website or the Android app.</p>

      <h2 className="text-xl font-semibold">Delete it yourself</h2>
      <ol className="list-decimal pl-6">
        <li>Sign in at <Link className="underline" href="/account">speakeng.fun/account</Link>.</li>
        <li>Scroll to <strong>Delete account</strong> and press <strong>Delete my account</strong>.</li>
      </ol>
      <p>Your login is removed straight away and you are signed out.</p>

      <h2 className="text-xl font-semibold">Ask us to delete it</h2>
      <p>
        If you can&apos;t sign in, email <a className="underline" href={`mailto:${CONTACT.grievanceEmail}?subject=Delete%20my%20SpeakEng%20account`}>{CONTACT.grievanceEmail}</a> from
        the email address on your account, with the subject &ldquo;Delete my SpeakEng account&rdquo;. We delete it within 30 days and confirm by email.
      </p>

      <h2 className="text-xl font-semibold">What is deleted</h2>
      <ul className="list-disc pl-6">
        <li>Your login, name, profile, photo and bio.</li>
        <li>All your speaking recordings. Your past scores stay only as numbers on the anonymised account, under the name &ldquo;Deleted learner&rdquo;.</li>
        <li>The text of your posts, comments and messages.</li>
      </ul>

      <h2 className="text-xl font-semibold">What we keep</h2>
      <ul className="list-disc pl-6">
        <li>Payment and GST invoice records, for the period Indian tax law requires.</li>
        <li>A record that the account was deleted, kept for security and legal reasons.</li>
      </ul>

      <p>Questions: {CONTACT.grievanceEmail}, {CONTACT.phoneDisplay}. See also our <Link className="underline" href="/legal/privacy">privacy policy</Link>.</p>
    </article>
  );
}
