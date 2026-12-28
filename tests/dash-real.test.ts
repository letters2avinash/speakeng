import { it, expect } from "vitest";
import { istDay, evaluateGuarantee } from "@/lib/progress/guarantee";
import { xpForScores, levelFor } from "@/lib/gamify/xp";

it("dashboard maths on real learner data does not throw", () => {
  const rows = [
    ["2026-12-28 10:07:26.657687+00", 95], ["2026-12-28 09:55:24.273272+00", 96],
    ["2026-12-28 09:41:09.093162+00", 95], ["2026-12-28 09:14:18.438179+00", 84],
    ["2026-12-28 08:57:13.910949+00", 92],
  ] as const;
  const scored = rows.map(([t, o]) => ({ day: istDay(t as string), overall: o }));
  const check = evaluateGuarantee({ today: istDay(new Date()), practiceDays: ["2026-12-28"], scored: scored as never });
  expect(check).toBeTruthy();
  expect(levelFor(xpForScores(rows.map((r) => r[1]))).level).toBeGreaterThan(0);
});
