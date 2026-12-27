import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/server";
import { verifyCashfreeWebhook } from "@/lib/payments/cashfree";
import { fulfilOrder } from "@/lib/payments/fulfil";

export const runtime = "nodejs";

/**
 * Cashfree webhook. Verifies the signature on the raw body, stores the event once (idempotent),
 * then fulfils paid orders after checking the status with Cashfree directly.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const secret = process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET_KEY;
  const ok = verifyCashfreeWebhook({
    rawBody,
    timestamp: request.headers.get("x-webhook-timestamp"),
    signature: request.headers.get("x-webhook-signature"),
    secret,
  });
  if (!ok) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  let event: { type?: string; data?: { order?: { order_id?: string }; payment?: { cf_payment_id?: string | number; payment_status?: string } } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const type = event.type ?? "UNKNOWN";
  const cfOrder = event.data?.order?.order_id;
  const cfPayment = event.data?.payment?.cf_payment_id;
  if (!cfOrder) return NextResponse.json({ ok: true, ignored: true });

  const admin = createServiceSupabase();
  const key = `${type}:${cfOrder}:${cfPayment ?? "none"}`;
  const { error: evErr } = await admin.from("payment_webhook_events").insert({ event_key: key, event_type: type, signature_ok: true, payload: event });
  if (evErr && evErr.code === "23505") return NextResponse.json({ ok: true, duplicate: true });

  const { data: order } = await admin.from("orders").select("id").eq("cashfree_order_id", cfOrder).maybeSingle();
  if (type === "PAYMENT_SUCCESS_WEBHOOK" && order) {
    const result = await fulfilOrder(order.id as string);
    await admin.from("payment_webhook_events").update({ processed_at: new Date().toISOString() }).eq("event_key", key);
    if (!result.ok) return NextResponse.json({ ok: false, reason: result.reason }, { status: 202 });
  } else if (type === "PAYMENT_FAILED_WEBHOOK" && order) {
    await admin.from("orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id).eq("status", "created");
    await admin.from("payment_webhook_events").update({ processed_at: new Date().toISOString() }).eq("event_key", key);
  }
  return NextResponse.json({ ok: true });
}
