import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatInr } from "@/lib/live/rules";

export const metadata = { title: "Plans and pricing" };

export default async function PricingPage() {
  const supabase = await createServerSupabase();
  const [{ data: plans }, { data: prices }] = await Promise.all([
    supabase.from("plans").select("id, name, description, amount_paise, billing_interval, features").eq("is_active", true).order("sort_order"),
    supabase.from("session_prices").select("id, label, amount_paise").eq("is_active", true),
  ]);
  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold">Plans and pricing</h1>
      <p className="mt-2 text-ink-700">Prices include GST at 18%. Start free, and upgrade when you want more practice.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <article className="rounded-2xl border border-ink-200 p-6">
          <h2 className="text-xl font-semibold">Free</h2>
          <p className="mt-2 text-3xl font-bold">{formatInr(0)}</p>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
            <li>Free courses and lessons</li>
            <li>15 speaking attempts a day</li>
            <li>Community, webinars and leaderboards</li>
          </ul>
          <Link href="/auth/sign-in?mode=sign-up" className="mt-6 inline-flex min-h-11 items-center rounded-lg border border-ink-950 px-4 font-semibold">Start free</Link>
        </article>
        {(plans ?? []).map((p) => (
          <article key={p.id} className="rounded-2xl border-2 border-brand-600 p-6">
            <h2 className="text-xl font-semibold">{p.name}</h2>
            <p className="mt-2 text-3xl font-bold">{formatInr(p.amount_paise)}<span className="text-base font-normal text-ink-500"> {p.billing_interval === "month" ? "per month" : "one time"}</span></p>
            <p className="mt-2 text-sm text-ink-700">{p.description}</p>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
              {((p.features as string[]) ?? []).map((f) => <li key={f}>{f}</li>)}
            </ul>
            <Link href={`/checkout?plan=${p.id}`} className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-ink-950 px-4 font-semibold text-white">Choose {p.name}</Link>
          </article>
        ))}
      </div>
      <h2 className="mt-12 text-xl font-semibold">Live sessions</h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {(prices ?? []).map((p) => (
          <li key={p.id} className="rounded-xl border border-ink-200 p-4 text-sm">
            <p className="font-semibold">{p.label}</p>
            <p>{formatInr(p.amount_paise)} per learner</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-ink-700">Webinars are always free. Refunds follow our <Link href="/legal/refund" className="underline">refund policy</Link>.</p>
    </section>
  );
}
