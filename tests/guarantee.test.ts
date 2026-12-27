import { describe, it, expect } from "vitest";
import { evaluateGuarantee, istDay } from "@/lib/progress/guarantee";

const TODAY = "2026-03-29"; // Sunday. Weeks end on 29 Mar, 22 Mar, 15 Mar, 8 Mar.

function days(from: string, count: number): string[] {
  const out: string[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  for (let i = 0; i < count; i++) {
    out.push(new Date(d.getTime() + i * 86400000).toISOString().slice(0, 10));
  }
  return out;
}

/** Monday to Friday of each of the four weeks ending 29 Mar: 2-6, 9-13, 16-20 and 23-27 March 2026. */
const fivePerWeek = [2, 9, 16, 23].flatMap((monday) => days(`2026-03-${String(monday).padStart(2, "0")}`, 5));

describe("progress guarantee", () => {
  it("is eligible when practice is steady and the score does not rise", () => {
    const scored = [
      { day: "2026-03-02", overall: 70 }, { day: "2026-03-03", overall: 72 }, { day: "2026-03-04", overall: 69 },
      { day: "2026-03-24", overall: 71 }, { day: "2026-03-25", overall: 70 }, { day: "2026-03-26", overall: 72 },
    ];
    const r = evaluateGuarantee({ today: TODAY, practiceDays: fivePerWeek, scored });
    expect(r.weeklyPracticeDays).toEqual([5, 5, 5, 5]);
    expect(r.eligible).toBe(true);
    expect(r.reasons).toEqual([]);
  });

  it("is not eligible when one week has fewer than five practice days", () => {
    const practice = fivePerWeek.filter((d) => d !== "2026-03-16" && d !== "2026-03-18");
    const scored = [
      { day: "2026-03-02", overall: 70 }, { day: "2026-03-03", overall: 70 }, { day: "2026-03-04", overall: 70 },
      { day: "2026-03-24", overall: 70 }, { day: "2026-03-25", overall: 70 }, { day: "2026-03-26", overall: 70 },
    ];
    const r = evaluateGuarantee({ today: TODAY, practiceDays: practice, scored });
    expect(r.eligible).toBe(false);
    expect(r.weeklyPracticeDays[2]).toBe(3);
  });

  it("is not eligible when the score rose by the threshold or more", () => {
    const scored = [
      { day: "2026-03-02", overall: 60 }, { day: "2026-03-03", overall: 60 }, { day: "2026-03-04", overall: 60 },
      { day: "2026-03-24", overall: 70 }, { day: "2026-03-25", overall: 70 }, { day: "2026-03-26", overall: 70 },
    ];
    const r = evaluateGuarantee({ today: TODAY, practiceDays: fivePerWeek, scored });
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/risen/);
  });

  it("a rise of less than the threshold still counts as no rise", () => {
    const scored = [
      { day: "2026-03-02", overall: 70 }, { day: "2026-03-03", overall: 70 }, { day: "2026-03-04", overall: 70 },
      { day: "2026-03-24", overall: 71 }, { day: "2026-03-25", overall: 71 }, { day: "2026-03-26", overall: 71 },
    ];
    expect(evaluateGuarantee({ today: TODAY, practiceDays: fivePerWeek, scored }).eligible).toBe(true);
  });

  it("needs scored answers in both the first and latest week", () => {
    const scored = [{ day: "2026-03-24", overall: 70 }];
    const r = evaluateGuarantee({ today: TODAY, practiceDays: fivePerWeek, scored });
    expect(r.eligible).toBe(false);
  });

  it("works out India calendar days", () => {
    expect(istDay("2026-03-10T19:00:00Z")).toBe("2026-03-11");
    expect(istDay("2026-03-10T10:00:00Z")).toBe("2026-03-10");
  });

  it("the test helper produces consecutive days", () => {
    expect(days("2026-03-01", 3)).toEqual(["2026-03-01", "2026-03-02", "2026-03-03"]);
  });
});
