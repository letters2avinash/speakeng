import { notFound, redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { formatInr } from "@/lib/live/rules";
import { CheckoutForm } from "./checkout-form";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const me = await getCurrentProfile();
  if (!me) redirect(`/auth/sign-in?next=${encodeURIComponent(`/checkout?${new URLSearchParams(sp as Record<string, string>).toString()}`)}`);
  const supabase = await createServerSupabase();

  if (sp.plan) {
    const { data: plan } = await supabase.from("plans").select("id, name, description, amount_paise, billing_interval").eq("id", sp.plan).eq("is_active", true).maybeSingle();
    if (!plan) notFound();
    return (
      <section className="mx-auto max-w-lg px-4 py-10">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <p data-app-only className="mt-6 rounded-lg bg-accent-100 p-3 text-sm text-ink-900">Plans and paid sessions are not available in the Android app yet.</p>
        <div data-web-only className="mt-6">
          <CheckoutForm kind="plan" itemId={plan.id} label={plan.name} priceLabel={`${formatInr(plan.amount_paise)}${plan.billing_interval === "month" ? " per month" : " one time"}`} />
        </div>
      </section>
    );
  }

  if (sp.slot && sp.seat) {
    const { data: slot } = await supabase.from("session_slots").select("id, skill, kind, starts_at, duration_minutes").eq("id", sp.slot).maybeSingle();
    if (!slot) notFound();
    const seatLabel = sp.seat === "group" ? "Group seat" : sp.seat === "personal_solo" ? "Solo personalised session" : "Personalised seat (shared)";
    return (
      <section className="mx-auto max-w-lg px-4 py-10">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <p className="mt-2 text-sm text-ink-700">{slot.skill} · {new Date(slot.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST</p>
        <p data-app-only className="mt-6 rounded-lg bg-accent-100 p-3 text-sm text-ink-900">Plans and paid sessions are not available in the Android app yet.</p>
        <div data-web-only className="mt-6">
          <CheckoutForm kind="session" itemId={sp.seat} slotId={slot.id} seatType={sp.seat} label={seatLabel} priceLabel="Price per learner" />
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-lg px-4 py-10">
      <p data-web-only>Choose a plan or a session first. <a className="underline" href="/pricing">See plans</a>.</p>
    </section>
  );
}
