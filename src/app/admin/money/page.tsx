import { requireArea } from "@/lib/admin/guard";
import { createServiceSupabase } from "@/lib/supabase/server";
import { formatInr } from "@/lib/live/rules";
import { PriceForm, CouponForm } from "./forms";

export const metadata = { title: "Payments" };

export default async function MoneyPage() {
  await requireArea("money");
  const admin = createServiceSupabase();
  const [{ data: plans }, { data: prices }, { data: coupons }, { data: orders }, { data: events }] = await Promise.all([
    admin.from("plans").select("id, name, amount_paise, is_active").order("sort_order"),
    admin.from("session_prices").select("id, label, amount_paise, is_active").order("id"),
    admin.from("coupons").select("code, percent_off, amount_off_paise, redeemed_count, max_redemptions, is_active, valid_until").order("code"),
    admin.from("orders").select("id, kind, item_id, total_paise, status, created_at, metadata").order("created_at", { ascending: false }).limit(60),
    admin.from("payment_webhook_events").select("id, event_type, received_at, processed_at").order("received_at", { ascending: false }).limit(20),
  ]);
  const refunds = (orders ?? []).filter((o) => (o.metadata as { refund_required?: boolean })?.refund_required);
  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold">Payments</h1>
        <p className="mt-1 text-sm text-ink-700">Cashfree is in <strong>sandbox</strong> unless live payments are switched on in the server settings. Prices are GST-inclusive.</p>
      </div>
      {refunds.length > 0 && (
        <div role="alert" className="rounded-xl bg-danger-100 p-4 text-sm text-danger-600">{refunds.length} paid order(s) need a manual refund: a seat was not available after payment.</div>
      )}
      <div>
        <h2 className="text-lg font-semibold">Prices</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {(plans ?? []).map((p) => <PriceForm key={`plan-${p.id}`} kind="plan" id={p.id} label={p.name} rupees={p.amount_paise / 100} active={p.is_active} />)}
          {(prices ?? []).map((p) => <PriceForm key={`session-${p.id}`} kind="session" id={p.id} label={p.label} rupees={p.amount_paise / 100} active={p.is_active} />)}
        </div>
      </div>
      <div>
        <h2 className="text-lg font-semibold">Coupons</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {(coupons ?? []).map((c) => <li key={c.code}>{c.code} · {c.percent_off ? `${c.percent_off}% off` : formatInr(c.amount_off_paise ?? 0) + " off"} · used {c.redeemed_count}{c.max_redemptions ? ` of ${c.max_redemptions}` : ""} · {c.is_active ? "active" : "off"}</li>)}
        </ul>
        <div className="mt-4"><CouponForm /></div>
      </div>
      <div>
        <h2 className="text-lg font-semibold">Recent orders</h2>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-ink-500"><tr><th>Date</th><th>Item</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>
            {(orders ?? []).map((o) => <tr key={o.id} className="border-t border-ink-100"><td className="py-1">{new Date(o.created_at as string).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</td><td>{o.item_id}</td><td className="tabular-nums">{formatInr(o.total_paise as number)}</td><td>{o.status}</td></tr>)}
          </tbody>
        </table>
      </div>
      <div>
        <h2 className="text-lg font-semibold">Webhook events</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {(events ?? []).map((e) => <li key={e.id}>{e.event_type} · {new Date(e.received_at as string).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {e.processed_at ? "processed" : "waiting"}</li>)}
        </ul>
      </div>
    </section>
  );
}
