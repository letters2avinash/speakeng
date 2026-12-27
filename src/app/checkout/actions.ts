"use server";

import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { createCashfreeOrder, cashfreeConfigured, cashfreeBase } from "@/lib/payments/cashfree";
import { applyCoupon, normaliseCode, type Coupon } from "@/lib/billing/coupons";
import { canBook, type SeatType, type SlotKind } from "@/lib/live/rules";
import { STATE_CODES } from "@/lib/billing/gst";
import { siteUrl } from "@/lib/config/site";
import { minorFeatureSet } from "@/lib/safety/age";
import { z } from "zod";

export type CheckoutState = { ok: true; orderId: string; paymentSessionId: string; mode: "sandbox" | "production" } | { ok: false; message: string } | undefined;

const schema = z.object({
  kind: z.enum(["plan", "session"]),
  itemId: z.string().min(1).max(64),
  slotId: z.string().uuid().optional(),
  seatType: z.enum(["group", "personal_shared", "personal_solo"]).optional(),
  coupon: z.string().max(40).optional(),
  customerName: z.string().trim().min(2).max(100),
  phone: z.string().regex(/^[6-9][0-9]{9}$/, "Enter a 10-digit mobile number"),
  stateCode: z.string().regex(/^[0-9]{2}$/),
  gstin: z.string().trim().toUpperCase().regex(/^$|^[0-9A-Z]{15}$/, "GSTIN must be 15 characters").optional(),
});

const SEAT_PRICE_ID: Record<SeatType, string> = { group: "group_seat", personal_shared: "personal_shared_seat", personal_solo: "personal_solo_seat" };

/** Creates the order, prices it on the server, and opens a Cashfree payment session. Prices never come from the browser. */
export async function createOrderAction(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to continue." };
  if (!STATE_CODES.some(([c]) => c === String(formData.get("stateCode")))) return { ok: false, message: "Choose your state." };
  const parsed = schema.safeParse({
    kind: formData.get("kind"),
    itemId: formData.get("itemId"),
    slotId: formData.get("slotId") || undefined,
    seatType: formData.get("seatType") || undefined,
    coupon: formData.get("coupon") || undefined,
    customerName: formData.get("customerName"),
    phone: formData.get("phone"),
    stateCode: formData.get("stateCode"),
    gstin: formData.get("gstin") || undefined,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the details." };
  const v = parsed.data;
  if (!cashfreeConfigured()) return { ok: false, message: "Payments are not available yet. Please try again later." };

  const admin = createServiceSupabase();
  const supabase = await createServerSupabase();
  let subtotal = 0;
  let slotId: string | null = null;
  let seat: SeatType | null = null;

  if (v.kind === "plan") {
    const { data: plan } = await supabase.from("plans").select("id, amount_paise, is_active").eq("id", v.itemId).maybeSingle();
    if (!plan || !plan.is_active) return { ok: false, message: "This plan is not available." };
    subtotal = plan.amount_paise as number;
  } else {
    if (!v.slotId || !v.seatType) return { ok: false, message: "Choose a session and a seat." };
    if (me.is_minor && !minorFeatureSet(me.consent_status === "verified").liveSessions) {
      return { ok: false, message: "Live sessions open once your guardian confirms consent." };
    }
    const { data: slot } = await admin.from("session_slots").select("id, kind, status, starts_at").eq("id", v.slotId).maybeSingle();
    if (!slot || slot.status !== "open" || new Date(slot.starts_at as string).getTime() < Date.now()) return { ok: false, message: "This session is no longer open." };
    const { data: taken } = await admin.from("bookings").select("seat_type").eq("slot_id", v.slotId).eq("status", "booked");
    const verdict = canBook(slot.kind as SlotKind, v.seatType, (taken ?? []).map((t) => t.seat_type as SeatType));
    if (!verdict.ok) return { ok: false, message: verdict.reason };
    const { data: price } = await admin.from("session_prices").select("amount_paise, is_active").eq("id", SEAT_PRICE_ID[v.seatType]).maybeSingle();
    if (!price || !price.is_active) return { ok: false, message: "This seat is not on sale." };
    subtotal = price.amount_paise as number;
    slotId = v.slotId;
    seat = v.seatType;
  }

  let discount = 0;
  let couponCode: string | null = null;
  if (v.coupon && normaliseCode(v.coupon)) {
    const code = normaliseCode(v.coupon);
    const { data: c } = await admin.from("coupons").select("*").eq("code", code).maybeSingle();
    const check = applyCoupon((c as Coupon | null) ?? null, subtotal, v.itemId);
    if (!check.ok) return { ok: false, message: check.reason };
    discount = check.discountPaise;
    couponCode = c ? code : null;
  }
  const total = subtotal - discount;
  if (total < 100) return { ok: false, message: "The amount is too small to charge." };

  const { data: order, error } = await admin
    .from("orders")
    .insert({
      user_id: me.id,
      kind: v.kind,
      item_id: v.kind === "plan" ? v.itemId : (seat as string),
      quantity: 1,
      subtotal_paise: subtotal,
      discount_paise: discount,
      total_paise: total,
      coupon_code: couponCode,
      billing_state_code: v.stateCode,
      slot_id: slotId,
      metadata: { customer_name: v.customerName, gstin: v.gstin || null, seat_type: seat, plan_id: v.kind === "plan" ? v.itemId : null },
      status: "created",
    })
    .select("id")
    .single();
  if (error || !order) return { ok: false, message: "We could not start your order. Please try again." };

  const cfOrderId = `SE_${order.id.replace(/-/g, "").slice(0, 24)}`;
  try {
    const session = await createCashfreeOrder({
      orderId: cfOrderId,
      amountPaise: total,
      customerId: me.id,
      customerPhone: v.phone,
      customerName: v.customerName,
      returnUrl: `${siteUrl()}/checkout/status?order=${order.id}`,
      notifyUrl: `${siteUrl()}/api/webhooks/cashfree`,
      note: v.kind === "plan" ? `SpeakEng ${v.itemId}` : `SpeakEng session seat`,
    });
    await admin.from("orders").update({ cashfree_order_id: cfOrderId, cashfree_session_id: session.paymentSessionId }).eq("id", order.id);
    return { ok: true, orderId: order.id as string, paymentSessionId: session.paymentSessionId, mode: cashfreeBase().includes("sandbox") ? "sandbox" : "production" };
  } catch (e) {
    await admin.from("orders").update({ status: "failed" }).eq("id", order.id);
    console.error("cashfree create failed", (e as Error).message);
    return { ok: false, message: "Payments are not available right now. Please try again later." };
  }
}
