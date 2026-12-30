import { BRAND, CONTACT } from "@/lib/config/site";
import { DraftBanner } from "@/components/legal/draft-banner";

export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <article className="prose-speakeng mx-auto max-w-3xl space-y-4 px-4 py-10 leading-relaxed text-ink-800">
      <DraftBanner />
      <h1 className="text-3xl font-bold">Privacy policy</h1>
      <p>{BRAND.name} is a product of {BRAND.parentCompany}. This policy explains what personal data we collect, why, and your rights under the Digital Personal Data Protection Act, 2023 (DPDP Act) and its rules.</p>

      <h2 className="text-xl font-semibold">What we collect</h2>
      <ul className="list-disc pl-6">
        <li>Account data: name, email, password (stored hashed by our authentication provider), age band you declare, and your preferred language.</li>
        <li>Learning data: lesson progress, quiz results, practice days, and speaking recordings with the scores they produce.</li>
        <li>Community data: posts, comments, messages, friend connections and reports you make or receive.</li>
        <li>Payment data: order and invoice records. We do not store card numbers. Payments are processed by Cashfree Payments.</li>
        <li>Technical data: basic logs needed to keep the service secure and working. We do not use advertising trackers.</li>
      </ul>

      <h2 className="text-xl font-semibold">Why we use it</h2>
      <p>To provide the courses, speaking feedback, live sessions and community; to take payments and issue GST invoices; to send reminders and important service messages; to keep the service safe.</p>

      <h2 className="text-xl font-semibold">Children and teenagers</h2>
      <p>SpeakEng is for learners aged 13 and above. For learners under 18 we need verifiable consent from a parent or guardian before we open community, messaging and live-session features. Under-18 profiles are private by default. Their posts go to friends only. Their name appears as &ldquo;Young learner&rdquo; on public leaderboards. We do not track them for targeted advertising, and we do not show their location.</p>

      <h2 className="text-xl font-semibold">Speech and audio</h2>
      <p>Speaking recordings are used only to score your answer and show your feedback. They are stored in a private area and are never used to train models [confirm with counsel and the speech providers&apos; terms before launch]. Recordings are processed by Azure AI Speech and Google Gemini under their data terms [confirm].</p>

      <h2 className="text-xl font-semibold">Who we share with</h2>
      <p>Hosting and database providers (Vercel, Supabase), speech and AI providers named above, Cashfree for payments, and email and push providers. We do not sell personal data.</p>

      <h2 className="text-xl font-semibold">How long we keep it</h2>
      <p>Speaking recordings are deleted after 30 days. Deleted accounts are anonymised. Payment and GST records are kept for as long as Indian tax law requires.</p>

      <h2 className="text-xl font-semibold">Your rights</h2>
      <p>You can ask for a copy of your data, correct it, delete your account, withdraw consent, and make a complaint. Use the account page to edit or delete. Use the data export on your account page for a copy. For anything else, contact our grievance officer.</p>

      <h2 className="text-xl font-semibold">Grievances</h2>
      <p>See our <a className="underline" href="/legal/grievance">grievance officer page</a>. Contact: {CONTACT.grievanceEmail}, {CONTACT.phoneDisplay}.</p>

      <h2 className="text-xl font-semibold">Changes</h2>
      <p>We will tell you about material changes in the app before they take effect.</p>
    </article>
  );
}
