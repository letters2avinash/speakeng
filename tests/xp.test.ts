import { describe, expect, it } from "vitest";
import { levelFor, xpForScores } from "@/lib/gamify/xp";

describe("XP and levels", () => {
  it("earns a tenth of each score", () => {
    expect(xpForScores([90, 80])).toBe(17);
    expect(xpForScores([])).toBe(0);
  });
  it("moves up a level every 100 XP", () => {
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(150).into).toBe(50);
  });
});
