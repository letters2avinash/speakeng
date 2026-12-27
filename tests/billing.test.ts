import { describe, it, expect } from "vitest";
import { splitInclusiveGst, invoiceNumber, GST_RATE_PERCENT } from "@/lib/billing/gst";
import { applyCoupon, normaliseCode, type Coupon } from "@/lib/billing/coupons";
import { entitlementFrom, courseOpen, LIMITS } from "@/lib/billing/entitlements";

describe("GST on inclusive prices", () => {
  it("splits 199 rupees for a same-state supply into CGST and SGST that add up", () => {
    const r = splitInclusiveGst(19900, "27", "27");
    expect(r.taxablePaise + r.cgstPaise + r.sgstPaise).toBe(19900);
    expect(r.igstPaise).toBe(0);
    expect(r.taxablePaise).toBe(16864); // 19900 / 1.18 rounded
    expect(Math.abs(r.cgstPaise - r.sgstPaise)).toBeLessThanOrEqual(1);
  });
  it("uses IGST for an inter-state supply", () => {
    const r = splitInclusiveGst(19900, "27", "29");
    expect(r.igstPaise).toBe(19900 - 16864);
    expect(r.cgstPaise + r.sgstPaise).toBe(0);
  });
  it("the tax is 18 percent of the taxable value, to the paisa", () => {
    const r = splitInclusiveGst(118000, "07", "07");
    expect(r.taxablePaise).toBe(100000);
    expect(r.cgstPaise + r.sgstPaise).toBe(18000);
    expect(GST_RATE_PERCENT).toBe(18);
  });
  it("rejects bad input", () => {
    expect(() => splitInclusiveGst(-1, "27", "27")).toThrow(RangeError);
    expect(() => splitInclusiveGst(1.5, "27", "27")).toThrow(RangeError);
    expect(() => splitInclusiveGst(100, "7", "27")).toThrow(RangeError);
  });
});

describe("invoice numbers", () => {
  it("use the Indian financial year (April to March)", () => {
    expect(invoiceNumber(1, new Date("2026-05-01T00:00:00Z"))).toBe("TE/2026-27/000001");
    expect(invoiceNumber(42, new Date("2027-02-10T00:00:00Z"))).toBe("TE/2026-27/000042");
    expect(invoiceNumber(7, new Date("2027-04-01T00:00:00Z"))).toBe("TE/2027-28/000007");
  });
  it("rejects a sequence below one", () => {
    expect(() => invoiceNumber(0, new Date())).toThrow(RangeError);
  });
});

const coupon = (over: Partial<Coupon> = {}): Coupon => ({
  code: "WELCOME10", percent_off: 10, amount_off_paise: null, max_redemptions: null, redeemed_count: 0,
  valid_from: "2026-01-01T00:00:00Z", valid_until: null, applies_to: null, is_active: true, ...over,
});

describe("coupons", () => {
  const NOW = new Date("2026-06-01T00:00:00Z");
  it("no coupon means no discount", () => {
    expect(applyCoupon(null, 19900, "plus_monthly", NOW)).toEqual({ ok: true, discountPaise: 0 });
  });
  it("percentage discounts round down", () => {
    expect(applyCoupon(coupon(), 19999, "plus_monthly", NOW)).toEqual({ ok: true, discountPaise: 1999 });
  });
  it("flat discounts never exceed the subtotal", () => {
    expect(applyCoupon(coupon({ percent_off: null, amount_off_paise: 50000 }), 19900, "plus_monthly", NOW)).toEqual({ ok: true, discountPaise: 19900 });
  });
  it("rejects inactive, expired, not-yet-valid and fully used codes", () => {
    expect(applyCoupon(coupon({ is_active: false }), 100, "x", NOW).ok).toBe(false);
    expect(applyCoupon(coupon({ valid_until: "2026-05-01T00:00:00Z" }), 100, "x", NOW).ok).toBe(false);
    expect(applyCoupon(coupon({ valid_from: "2026-12-01T00:00:00Z" }), 100, "x", NOW).ok).toBe(false);
    expect(applyCoupon(coupon({ max_redemptions: 5, redeemed_count: 5 }), 100, "x", NOW).ok).toBe(false);
  });
  it("respects the items a code applies to", () => {
    expect(applyCoupon(coupon({ applies_to: ["programme_12w"] }), 100, "plus_monthly", NOW).ok).toBe(false);
    expect(applyCoupon(coupon({ applies_to: ["programme_12w"] }), 100, "programme_12w", NOW).ok).toBe(true);
  });
  it("normalises typed codes", () => {
    expect(normaliseCode("  welcome 10 ")).toBe("WELCOME10");
  });
});

describe("entitlements", () => {
  const NOW = new Date("2026-06-01T00:00:00Z");
  it("a learner with no subscription is on the free tier", () => {
    expect(entitlementFrom([], NOW).tier).toBe("free");
    expect(entitlementFrom([], NOW).limits.dailySpeakingAttempts).toBe(LIMITS.free.dailySpeakingAttempts);
    expect(LIMITS.free.dailySpeakingAttempts).toBe(5);
    expect(LIMITS.plus.monthlySpeakingAttempts).toBe(150);
  });
  it("an active plus subscription unlocks plus limits", () => {
    const r = entitlementFrom([{ plan_id: "plus_monthly", status: "active", current_period_end: "2026-07-01T00:00:00Z", access_tier: "plus" }], NOW);
    expect(r.tier).toBe("plus");
    expect(r.limits.strictMode).toBe(true);
  });
  it("expired or cancelled subscriptions do not count", () => {
    expect(entitlementFrom([{ plan_id: "plus_monthly", status: "active", current_period_end: "2026-05-01T00:00:00Z", access_tier: "plus" }], NOW).tier).toBe("free");
    expect(entitlementFrom([{ plan_id: "plus_monthly", status: "cancelled", current_period_end: "2026-07-01T00:00:00Z", access_tier: "plus" }], NOW).tier).toBe("free");
  });
  it("programme outranks plus", () => {
    const r = entitlementFrom([
      { plan_id: "plus_monthly", status: "active", current_period_end: "2026-07-01T00:00:00Z", access_tier: "plus" },
      { plan_id: "programme_12w", status: "active", current_period_end: "2026-08-01T00:00:00Z", access_tier: "programme" },
    ], NOW);
    expect(r.tier).toBe("programme");
  });
  it("free courses are always open, paid ones need a plan", () => {
    expect(courseOpen("free", "free")).toBe(true);
    expect(courseOpen("plus", "free")).toBe(false);
    expect(courseOpen("plus", "plus")).toBe(true);
  });
});
