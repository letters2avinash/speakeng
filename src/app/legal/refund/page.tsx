import { BRAND, CONTACT } from "@/lib/config/site";
import { DraftBanner } from "@/components/legal/draft-banner";

export const metadata = { title: "Refund policy" };

export default function RefundPage() {
  return (
    <article className="prose-speakeng mx-auto max-w-3xl space-y-4 px-4 py-10 leading-relaxed text-ink-800">
      <DraftBanner />
      <h1 className="text-3xl font-bold">Refund policy</h1>
      <p>This policy covers {BRAND.name} plans, the 12-week programme and paid live sessions.</p>
      <h2 className="text-xl font-semibold">Monthly plans</h2>
      <p>You can cancel at any time. Cancelling stops the next renewal. You can get a full refund within 3 days of purchase, as set out below.</p>
      <h2 className="text-xl font-semibold">12-week programme</h2>
      <p>Full refund within 3 days of purchase. No refund after that.</p>
      <h2 className="text-xl font-semibold">Live sessions</h2>
      <p>Cancel at least 24 hours before a session for a full refund. Inside 24 hours, a credit to another session is offered. If we cancel or change a session, you get a full refund or a credit.</p>
      <h2 className="text-xl font-semibold">How refunds are paid</h2>
      <p>Refunds go back to the original payment method through Cashfree. They usually take 5 to 7 working days to appear. A GST credit note is issued where required.</p>
      <h2 className="text-xl font-semibold">Contact</h2>
      <p>{CONTACT.email} · {CONTACT.phoneDisplay}</p>
    </article>
  );
}
