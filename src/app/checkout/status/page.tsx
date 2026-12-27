import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Payment status" };

/** Shows the order result. The webhook is the source of truth, so this page only reads the order. */
export default async function StatusPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const supabase = await createServerSupabase();
  const { data } = order ? await supabase.from("orders").select("id, status, total_paise, kind").eq("id", order).maybeSingle() : { data: null };
  const pending = data?.status === "created";
  return (
    <section className="mx-auto max-w-lg px-4 py-16 text-center">
      {!data && <p>We could not find that order.</p>}
      {data?.status === "paid" && (<><h1 className="text-2xl font-bold">Payment received</h1><p className="mt-3 text-ink-700">Thank you. Your purchase is confirmed and the invoice is in your account.</p></>)}
      {pending && (<><h1 className="text-2xl font-bold">Confirming your payment</h1><p className="mt-3 text-ink-700">This can take a minute. Refresh this page shortly.</p></>)}
      {data?.status === "failed" && (<><h1 className="text-2xl font-bold">Payment not completed</h1><p className="mt-3 text-ink-700">No money was taken for an unfinished payment. Try again or contact us.</p></>)}
      <div className="mt-8 flex justify-center gap-4">
        <Link href="/account/billing" className="font-semibold underline">Billing</Link>
        <Link href="/dashboard" className="font-semibold underline">Dashboard</Link>
      </div>
    </section>
  );
}
