import Link from "next/link";
import { createServiceSupabase } from "@/lib/supabase/server";
import { formatInr } from "@/lib/live/rules";

export const metadata = { title: "Plans and pricing" };
// Public prices change rarely, so serve a cached copy and refresh every 5 minutes.
export const revalidate = 300;

const FREE = ["Free courses and lessons", "5 speaking attempts a day", "Community, webinars and leaderboards"];

export default async function PricingPage() {
  const supabase = createServiceSupabase();
  const [{ data: plans }, { data: prices }] = await Promise.all([
    supabase.from("plans").select("id, name, description, amount_paise, billing_interval, features").eq("is_active", true).order("sort_order"),
    supabase.from("session_prices").select("id, label, amount_paise").eq("is_active", true),
  ]);

  return (
    <section className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-sm font-semibold text-brand-600">Pricing</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Start free. Upgrade for more practice.</h1>
      <p data-web-only className="mt-2 text-sm text-ink-600">All prices include 18% GST.</p>

      <p data-app-only className="mt-6 rounded-lg bg-accent-100 p-3 text-sm text-ink-900">Plans and paid sessions are not available in the Android app yet.</p>

      <div data-web-only>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <article className="flex flex-col rounded-2xl border border-ink-200 bg-white p-5">
          <h2 className="font-semibold">Free</h2>
          <p className="mt-1 text-2xl font-bold">{formatInr(0)}</p>
          <ul className="mt-4 space-y-2 text-sm text-ink-700">
            {FREE.map((f) => (
              <li key={f} className="flex gap-2"><span aria-hidden="true" className="text-brand-600">✓</span>{f}</li>
            ))}
          </ul>
          <Link href="/auth/sign-in?mode=sign-up" className="mt-auto inline-flex min-h-10 items-center justify-center rounded-lg border border-ink-300 px-4 text-sm font-semibold hover:border-ink-950">
            Start free
          </Link>
        </article>

        {(plans ?? []).map((p) => (
          <article key={p.id} className="flex flex-col rounded-2xl border-2 border-brand-600 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{p.name}</h2>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-600">Most popular</span>
            </div>
            <p className="mt-1 text-2xl font-bold">
              {formatInr(p.amount_paise)}
              <span className="text-sm font-normal text-ink-500"> {p.billing_interval === "month" ? "/ month" : "one time"}</span>
            </p>
            <p className="mt-2 text-sm text-ink-600">{p.description}</p>
            <ul className="mt-4 space-y-2 text-sm text-ink-700">
              {((p.features as string[]) ?? []).map((f) => (
                <li key={f} className="flex gap-2"><span aria-hidden="true" className="text-brand-600">✓</span>{f}</li>
              ))}
            </ul>
            <Link href={`/checkout?plan=${p.id}`} className="mt-auto inline-flex min-h-10 items-center justify-center rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white hover:bg-ink-800">
              Choose {p.name}
            </Link>
          </article>
        ))}
      </div>

      <div className="mt-10 rounded-2xl bg-ink-50 p-5">
        <h2 className="font-semibold">Live session seats</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {(prices ?? []).map((p) => (
            <li key={p.id} className="rounded-xl bg-white p-3 text-sm">
              <p className="text-ink-600">{p.label}</p>
              <p className="font-semibold">{formatInr(p.amount_paise)} <span className="font-normal text-ink-500">per learner</span></p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink-600">
          Webinars are free. Refunds follow our <Link href="/legal/refund" className="underline">refund policy</Link>.
        </p>
      </div>
      </div>
    </section>
  );
}
