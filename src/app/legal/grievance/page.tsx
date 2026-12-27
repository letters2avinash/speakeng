import { BRAND, CONTACT } from "@/lib/config/site";
import { DraftBanner } from "@/components/legal/draft-banner";

export const metadata = { title: "Grievance officer" };

export default function GrievancePage() {
  const name = process.env.GRIEVANCE_OFFICER_NAME || "[Grievance officer name to be confirmed]";
  return (
    <article className="prose-speakeng mx-auto max-w-3xl space-y-4 px-4 py-10 leading-relaxed text-ink-800">
      <DraftBanner />
      <h1 className="text-3xl font-bold">Grievance officer</h1>
      <p>If you have a concern about your personal data, or about content or conduct on {BRAND.name}, contact our grievance officer.</p>
      <dl className="grid gap-2 rounded-2xl border border-ink-200 p-5 text-sm">
        <div><dt className="font-semibold">Name</dt><dd>{name}</dd></div>
        <div><dt className="font-semibold">Company</dt><dd>{BRAND.parentCompany}</dd></div>
        <div><dt className="font-semibold">Email</dt><dd><a className="underline" href={`mailto:${CONTACT.grievanceEmail}`}>{CONTACT.grievanceEmail}</a></dd></div>
        <div><dt className="font-semibold">Phone and WhatsApp Business</dt><dd><a className="underline" href={`tel:${CONTACT.phoneE164}`}>{CONTACT.phoneDisplay}</a></dd></div>
      </dl>
      <p>We acknowledge complaints promptly and respond within the timelines set by the DPDP Act, 2023 and its rules [confirm timelines with counsel]. You can also use the in-app report button on any post, comment, profile or message.</p>
    </article>
  );
}
