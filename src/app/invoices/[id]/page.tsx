import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatInr } from "@/lib/live/rules";
import { BRAND, CONTACT } from "@/lib/config/site";

export const metadata = { title: "Invoice" };

/** Tax invoice view. Printable. Visible to the buyer and to admins through RLS on invoices and orders. */
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data: inv } = await supabase
    .from("invoices")
    .select("invoice_number, issued_at, customer_name, customer_gstin, supplier_state_code, place_of_supply_state_code, sac_code, gst_rate_percent, taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise, orders(item_id, kind)")
    .eq("id", id)
    .maybeSingle();
  if (!inv) notFound();
  const interState = inv.igst_paise > 0;
  return (
    <article className="mx-auto max-w-2xl bg-white px-6 py-10 text-sm text-ink-900 print:p-0">
      <header className="flex justify-between">
        <div>
          <p className="text-lg font-bold">{BRAND.parentCompany}</p>
          <p className="text-ink-700">Product: {BRAND.name}</p>
          <p className="text-ink-700">{CONTACT.email} · {CONTACT.phoneDisplay}</p>
          <p className="text-ink-700">Supplier state code: {inv.supplier_state_code}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Tax invoice</p>
          <p>No. {inv.invoice_number}</p>
          <p>Date {new Date(inv.issued_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
        </div>
      </header>
      <section className="mt-8">
        <p className="font-semibold">Billed to</p>
        <p>{inv.customer_name}</p>
        {inv.customer_gstin && <p>GSTIN {inv.customer_gstin}</p>}
        <p>Place of supply (state code): {inv.place_of_supply_state_code}</p>
      </section>
      <table className="mt-8 w-full border-t border-ink-200">
        <thead><tr className="text-left text-ink-500"><th className="py-2">Description</th><th>SAC</th><th className="text-right">Taxable</th></tr></thead>
        <tbody>
          <tr className="border-t border-ink-100">
            <td className="py-2">{(inv.orders as unknown as { kind: string; item_id: string } | null)?.kind === "plan" ? "SpeakEng subscription or programme" : "Live session seat"}</td>
            <td>{inv.sac_code}</td>
            <td className="text-right tabular-nums">{formatInr(inv.taxable_paise)}</td>
          </tr>
        </tbody>
      </table>
      <dl className="mt-4 ml-auto w-72 space-y-1">
        {interState ? (
          <div className="flex justify-between"><dt>IGST @ {inv.gst_rate_percent}%</dt><dd className="tabular-nums">{formatInr(inv.igst_paise)}</dd></div>
        ) : (
          <>
            <div className="flex justify-between"><dt>CGST @ {inv.gst_rate_percent / 2}%</dt><dd className="tabular-nums">{formatInr(inv.cgst_paise)}</dd></div>
            <div className="flex justify-between"><dt>SGST @ {inv.gst_rate_percent / 2}%</dt><dd className="tabular-nums">{formatInr(inv.sgst_paise)}</dd></div>
          </>
        )}
        <div className="flex justify-between border-t border-ink-200 pt-2 font-semibold"><dt>Total (incl. GST)</dt><dd className="tabular-nums">{formatInr(inv.total_paise)}</dd></div>
      </dl>
      <p className="mt-10 text-xs text-ink-500">Amounts are inclusive of GST. This is a computer-generated invoice.</p>
    </article>
  );
}
