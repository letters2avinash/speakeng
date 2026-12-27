/**
 * Live session rules (pure, unit tested). The database repeats the seat and capacity rules (check_booking).
 */

export type SlotKind = "group" | "personal";
export type SeatType = "group" | "personal_shared" | "personal_solo";

export const CAPACITY: Record<SlotKind, number> = { group: 12, personal: 3 };
export const DURATION_RANGE = { min: 30, max: 120 } as const;
export const LEAD_TIME_MINUTES = 60;

export function validateSlot(input: { kind: SlotKind; startsAt: Date; durationMinutes: number; skill: string }, now: Date = new Date()): string[] {
  const errors: string[] = [];
  if (!input.skill.trim()) errors.push("Add the skill this session covers.");
  if (input.durationMinutes < DURATION_RANGE.min || input.durationMinutes > DURATION_RANGE.max) {
    errors.push(`Sessions run ${DURATION_RANGE.min} to ${DURATION_RANGE.max} minutes.`);
  }
  if (Number.isNaN(input.startsAt.getTime())) errors.push("Pick a valid start time.");
  else if (input.startsAt.getTime() < now.getTime() + LEAD_TIME_MINUTES * 60_000) {
    errors.push(`Publish slots at least ${LEAD_TIME_MINUTES} minutes ahead.`);
  }
  return errors;
}

/** Whether a new booking may be added to a slot, given the existing booked seat types. */
export function canBook(kind: SlotKind, seat: SeatType, existing: SeatType[]): { ok: true } | { ok: false; reason: string } {
  if (kind === "group" && seat !== "group") return { ok: false, reason: "Group sessions take group seats." };
  if (kind === "personal" && seat === "group") return { ok: false, reason: "Personalised sessions take personal seats." };
  if (existing.includes("personal_solo")) return { ok: false, reason: "This session is booked solo." };
  if (seat === "personal_solo" && existing.length > 0) return { ok: false, reason: "A solo seat needs an empty session." };
  if (existing.length >= CAPACITY[kind]) return { ok: false, reason: "This session is full." };
  return { ok: true };
}

export type PriceRow = { id: string; kind: SlotKind; seat_type: SeatType; amount_paise: number; is_active: boolean };

/** Price for a seat, from the database price table. Returns null when no active price exists. */
export function seatPricePaise(prices: PriceRow[], kind: SlotKind, seat: SeatType): PriceRow | null {
  return prices.find((p) => p.is_active && p.kind === kind && p.seat_type === seat) ?? null;
}

export function formatInr(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
