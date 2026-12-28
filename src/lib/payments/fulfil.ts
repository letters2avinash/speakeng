import "server-only";
import { createServiceSupabase } from "@/lib/supabase/server";
import { fetchCashfreeOrder } from "./cashfree";
import { splitInclusiveGst, invoiceNumber } from "@/lib/billing/gst";
import { canBook, type SeatType, type SlotKind } from "@/lib/live/rules";
import { notify } from "@/lib/notify";

/**
 * Turns a verified payment into what it bought: a subscription or a seat, plus a GST invoice.
 * Idempotent: a repeated webhook for a paid order does nothing. Amounts must match exactly.
 */
export async function fulfilOrder(orderId: string): Promise<{ ok: true; alreadyPaid?: boolean } | { ok: false; reason: string }> {
  const admin = createServiceSupabase();
  const { data: order } = await admin.from("orders").select("*").eq("id", orderId).maybeSingle();
  if (!order) return { ok: false, reason: "order_not_found" };
  if (order.status === "paid") return { ok: true, alreadyPaid: true };
  if (!order.cashfree_order_id) return { ok: false, reason: "no_provider_order" };

  // Ask Cashfree directly. The webhook body alone is not trusted for money.
  const remote = await fetchCashfreeOrder(order.cashfree_order_id as string);
  if (remote.order_status !== "PAID") return { ok: false, reason: `not_paid_${remote.order_status}` };
  if (Math.round(remote.order_amount * 100) !== order.total_paise) return { ok: false, reason: "amount_mismatch" };

  // Seat check before taking the payment as final (a seat may have filled while the learner paid).
  let seatType: SeatType | null = null;
  if (order.kind === "session") {
    const seat = (order.metadata as { seat_type?: SeatType })?.seat_type ?? "group";
    seatType = seat;
    const { data: slot } = await admin.from("session_slots").select("kind, status").eq("id", order.slot_id).maybeSingle();
    const { data: taken } = await admin.from("bookings").select("seat_type").eq("slot_id", order.slot_id).eq("status", "booked");
    if (!slot || slot.status !== "open") return refund(orderId, "slot_closed");
    const verdict = canBook(slot.kind as SlotKind, seat, (taken ?? []).map((t) => t.seat_type as SeatType));
    if (!verdict.ok) return refund(orderId, verdict.reason);
  }

  const paidAt = new Date().toISOString();
  const { error: upErr } = await admin.from("orders").update({ status: "paid", paid_at: paidAt, updated_at: paidAt }).eq("id", orderId).neq("status", "paid");
  if (upErr) return { ok: false, reason: "update_failed" };

  // A second webhook for the same order hits the unique rule. That means it is already fulfilled, so skip quietly.
  const { error: payErr } = await admin.from("payments").insert({
    order_id: orderId,
    cashfree_payment_id: null,
    amount_paise: order.total_paise,
    status: "SUCCESS",
    method: null,
    raw: { cashfree_status: remote.order_status },
  });
  if (payErr && payErr.code !== "23505") return { ok: false, reason: "payment_record_failed" };

  if (order.kind === "plan") {
    const { data: plan } = await admin.from("plans").select("id, duration_days, access_tier").eq("id", order.item_id).maybeSingle();
    if (plan) {
      const end = new Date(Date.now() + plan.duration_days * 86400000).toISOString();
      const { error: subErr } = await admin.from("subscriptions").insert({
        user_id: order.user_id,
        plan_id: plan.id,
        order_id: orderId,
        status: "active",
        current_period_start: paidAt,
        current_period_end: end,
      });
      if (subErr && subErr.code !== "23505") return { ok: false, reason: "subscription_failed" };
    }
  } else if (order.kind === "session" && seatType) {
    const { error: bookErr } = await admin.from("bookings").insert({ slot_id: order.slot_id, user_id: order.user_id, seat_type: seatType, order_id: orderId });
    if (bookErr) return refund(orderId, "booking_failed");
  }

  if (order.coupon_code) {
    const { data: c } = await admin.from("coupons").select("redeemed_count").eq("code", order.coupon_code).maybeSingle();
    if (c) await admin.from("coupons").update({ redeemed_count: (c.redeemed_count as number) + 1 }).eq("code", order.coupon_code);
  }

  await issueInvoice(orderId);
  await notify(order.user_id as string, "guarantee_decision", { url: "/account/billing", preview: "Your purchase is confirmed." }).catch(() => undefined);
  return { ok: true };
}

async function refund(orderId: string, reason: string) {
  const admin = createServiceSupabase();
  await admin.from("orders").update({ status: "failed", metadata: { refund_required: true, reason }, updated_at: new Date().toISOString() }).eq("id", orderId);
  await admin.from("audit_log").insert({ actor_id: null, action: "payment.refund_required", entity: "orders", entity_id: orderId, meta: { reason } });
  return { ok: false as const, reason };
}

/** Creates the invoice with GST split. Supplier state comes from env and must be set before live use. */
export async function issueInvoice(orderId: string) {
  const admin = createServiceSupabase();
  const supplierState = process.env.SUPPLIER_STATE_CODE;
  if (!supplierState) throw new Error("SUPPLIER_STATE_CODE is not set");
  const { data: order } = await admin.from("orders").select("id, user_id, total_paise, billing_state_code, metadata, kind, item_id").eq("id", orderId).single();
  if (!order) throw new Error("order missing");
  const { data: profile } = await admin.from("profiles").select("display_name").eq("id", order.user_id).single();
  const { data: seq } = await admin.rpc("nextval_invoice_seq");
  const number = invoiceNumber(Number(seq ?? 1), new Date());
  const place = (order.billing_state_code as string) ?? supplierState;
  const split = splitInclusiveGst(order.total_paise as number, supplierState, place);
  await admin.from("invoices").insert({
    order_id: orderId,
    invoice_number: number,
    customer_name: (order.metadata as { customer_name?: string })?.customer_name ?? profile?.display_name ?? "Learner",
    customer_gstin: (order.metadata as { gstin?: string })?.gstin ?? null,
    supplier_state_code: supplierState,
    place_of_supply_state_code: place,
    sac_code: process.env.SAC_CODE ?? "999293",
    gst_rate_percent: split.rate,
    taxable_paise: split.taxablePaise,
    cgst_paise: split.cgstPaise,
    sgst_paise: split.sgstPaise,
    igst_paise: split.igstPaise,
    total_paise: split.totalPaise,
  });
  return number;
}
