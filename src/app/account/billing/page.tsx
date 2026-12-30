import Link from "next/link";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatInr } from "@/lib/live/rules";

export const metadata = { title: "Billing" };

export default async function BillingPage() {
  const me = await requireProfile("/account/billing");
  const supabase = await createServerSupabase();
  const [{ data: orders }, { data: invoices }, { data: subs }] = await Promise.all([
    supabase.from("orders").select("id, kind, item_id, total_paise, status, created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("invoices").select("id, order_id, invoice_number, issued_at, total_paise").order("issued_at", { ascending: false }).limit(50),
    supabase.from("subscriptions").select("plan_id, status, current_period_end, plans(name)").eq("user_id", me.id).order("current_period_end", { ascending: false }),
  ]);
  const invByOrder = new Map((invoices ?? []).map((i) => [i.order_id as string, i]));
  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold">Billing</h1>
      <div className="mt-6 rounded-2xl border border-ink-200 p-5">
        <h2 className="font-semibold">Your plan</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {(subs ?? []).map((s, i) => (
            <li key={i}>{(s.plans as unknown as { name: string } | null)?.name ?? s.plan_id} · {s.status} · until {new Date(s.current_period_end as string).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</li>
          ))}
          {(subs ?? []).length === 0 && <li>Free.<span data-web-only> <Link href="/pricing" className="underline">See plans</Link>.</span></li>}
        </ul>
      </div>
      <h2 className="mt-8 font-semibold">Orders and invoices</h2>
      <table className="mt-3 w-full text-left text-sm">
        <thead className="text-ink-500"><tr><th className="py-2">Date</th><th>Item</th><th>Amount</th><th>Status</th><th>Invoice</th></tr></thead>
        <tbody>
          {(orders ?? []).map((o) => {
            const inv = invByOrder.get(o.id as string);
            return (
              <tr key={o.id} className="border-t border-ink-100">
                <td className="py-2">{new Date(o.created_at as string).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
                <td>{o.item_id}</td>
                <td className="tabular-nums">{formatInr(o.total_paise as number)}</td>
                <td>{o.status}</td>
                <td>{inv ? <Link href={`/invoices/${inv.id}`} className="underline">{inv.invoice_number}</Link> : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {(orders ?? []).length === 0 && <p className="mt-4 text-sm text-ink-700">No orders yet.</p>}
    </section>
  );
}
