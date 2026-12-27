import { requireArea } from "@/lib/admin/guard";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatInr } from "@/lib/live/rules";

export const metadata = { title: "Admin analytics" };

export default async function AdminHome() {
  await requireArea("analytics");
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc("admin_analytics", { p_days: 30 });
  const a = (data ?? {}) as Record<string, number | Array<{ day: string; n: number }>>;
  const cards: Array<[string, string]> = [
    ["Sign-ups (30 days)", String(a.signups ?? 0)],
    ["Active learners (7 days)", String(a.active_learners_7d ?? 0)],
    ["Speaking attempts (30 days)", String(a.attempts ?? 0)],
    ["Scored attempts (30 days)", String(a.scored_attempts ?? 0)],
    ["Paid orders (30 days)", String(a.paid_orders ?? 0)],
    ["Revenue (30 days, incl. GST)", formatInr(Number(a.revenue_paise ?? 0))],
    ["Open reports", String(a.open_reports ?? 0)],
    ["Guarantee claims waiting", String(a.pending_guarantee_claims ?? 0)],
    ["Scores flagged for review", String(a.flagged_scores ?? 0)],
  ];
  const byDay = (a.signups_by_day as Array<{ day: string; n: number }>) ?? [];
  return (
    <section>
      <h1 className="text-2xl font-bold">Analytics</h1>
      <p className="mt-1 text-sm text-ink-700">Last 30 days. Dates are India time.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-ink-50 p-4">
            <p className="text-xs text-ink-500">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-8 font-semibold">Sign-ups by day</h2>
      <ul className="mt-2 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-4">
        {byDay.map((d) => <li key={d.day}>{d.day}: {d.n}</li>)}
        {byDay.length === 0 && <li className="text-ink-700">No sign-ups in this window.</li>}
      </ul>
    </section>
  );
}
