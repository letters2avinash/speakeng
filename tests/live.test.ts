import { describe, it, expect } from "vitest";
import { validateSlot, canBook, seatPricePaise, formatInr, CAPACITY } from "@/lib/live/rules";

const NOW = new Date("2026-04-01T10:00:00Z");
const later = (mins: number) => new Date(NOW.getTime() + mins * 60_000);

describe("slot validation", () => {
  it("accepts a well-formed future slot", () => {
    expect(validateSlot({ kind: "group", startsAt: later(240), durationMinutes: 60, skill: "Confidence" }, NOW)).toEqual([]);
  });
  it("needs at least an hour of notice", () => {
    expect(validateSlot({ kind: "group", startsAt: later(30), durationMinutes: 60, skill: "x" }, NOW)[0]).toMatch(/60 minutes ahead/);
  });
  it("keeps duration within 30 to 120 minutes", () => {
    expect(validateSlot({ kind: "group", startsAt: later(240), durationMinutes: 20, skill: "x" }, NOW)[0]).toMatch(/30 to 120/);
    expect(validateSlot({ kind: "group", startsAt: later(240), durationMinutes: 130, skill: "x" }, NOW)[0]).toMatch(/30 to 120/);
  });
  it("needs a skill and a valid date", () => {
    expect(validateSlot({ kind: "personal", startsAt: later(240), durationMinutes: 45, skill: " " }, NOW)).toContain("Add the skill this session covers.");
    expect(validateSlot({ kind: "personal", startsAt: new Date("x"), durationMinutes: 45, skill: "a" }, NOW)).toContain("Pick a valid start time.");
  });
});

describe("booking seats", () => {
  it("group sessions hold 12 learners and then refuse", () => {
    expect(CAPACITY.group).toBe(12);
    const twelve = Array(12).fill("group") as "group"[];
    expect(canBook("group", "group", twelve.slice(0, 11))).toEqual({ ok: true });
    expect(canBook("group", "group", twelve)).toEqual({ ok: false, reason: "This session is full." });
  });
  it("personalised sessions hold 3 learners", () => {
    expect(canBook("personal", "personal_shared", ["personal_shared", "personal_shared"])).toEqual({ ok: true });
    expect(canBook("personal", "personal_shared", ["personal_shared", "personal_shared", "personal_shared"]).ok).toBe(false);
  });
  it("seat type must match the session kind", () => {
    expect(canBook("group", "personal_shared", []).ok).toBe(false);
    expect(canBook("personal", "group", []).ok).toBe(false);
  });
  it("a solo seat needs an empty session and blocks others", () => {
    expect(canBook("personal", "personal_solo", []).ok).toBe(true);
    expect(canBook("personal", "personal_solo", ["personal_shared"]).ok).toBe(false);
    expect(canBook("personal", "personal_shared", ["personal_solo"]).ok).toBe(false);
  });
});

describe("prices", () => {
  const prices = [
    { id: "g", kind: "group" as const, seat_type: "group" as const, amount_paise: 29900, is_active: true },
    { id: "p", kind: "personal" as const, seat_type: "personal_shared" as const, amount_paise: 69900, is_active: true },
    { id: "old", kind: "group" as const, seat_type: "group" as const, amount_paise: 1, is_active: false },
  ];
  it("finds the active price for a seat", () => {
    expect(seatPricePaise(prices, "group", "group")?.id).toBe("g");
    expect(seatPricePaise(prices, "personal", "personal_solo")).toBeNull();
  });
  it("formats rupees in Indian style", () => {
    expect(formatInr(29900)).toBe("₹299");
    expect(formatInr(1234500)).toBe("₹12,345");
  });
});
