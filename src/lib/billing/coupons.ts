/** Coupon rules (pure, unit tested). Discounts apply to the pre-GST price, and the total stays GST-inclusive. */

export type Coupon = {
  code: string;
  percent_off: number | null;
  amount_off_paise: number | null;
  max_redemptions: number | null;
  redeemed_count: number;
  valid_from: string;
  valid_until: string | null;
  applies_to: string[] | null;
  is_active: boolean;
};

export type CouponCheck = { ok: true; discountPaise: number } | { ok: false; reason: string };

export function applyCoupon(coupon: Coupon | null, subtotalPaise: number, itemId: string, now: Date = new Date()): CouponCheck {
  if (!coupon) return { ok: true, discountPaise: 0 };
  if (!coupon.is_active) return { ok: false, reason: "This code is no longer active." };
  if (now < new Date(coupon.valid_from)) return { ok: false, reason: "This code is not active yet." };
  if (coupon.valid_until && now > new Date(coupon.valid_until)) return { ok: false, reason: "This code has expired." };
  if (coupon.max_redemptions !== null && coupon.redeemed_count >= coupon.max_redemptions) return { ok: false, reason: "This code has been fully used." };
  if (coupon.applies_to && coupon.applies_to.length > 0 && !coupon.applies_to.includes(itemId)) return { ok: false, reason: "This code does not apply to this item." };
  if (subtotalPaise <= 0) return { ok: false, reason: "There is nothing to discount." };

  let discount = 0;
  if (coupon.percent_off !== null) discount = Math.floor((subtotalPaise * coupon.percent_off) / 100);
  else if (coupon.amount_off_paise !== null) discount = coupon.amount_off_paise;
  discount = Math.min(Math.max(0, discount), subtotalPaise);
  return { ok: true, discountPaise: discount };
}

/** Normalises a code typed by a learner. Codes are stored in upper case. */
export function normaliseCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}
