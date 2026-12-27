/**
 * Progress guarantee rule (pure, unit tested).
 *
 * A learner who practises at least 5 distinct days in each of 4 consecutive weeks, and whose
 * Speaking Score does not rise, is flagged for a free month. An admin approves the claim.
 * Weeks are 7-day windows ending on the given day (India calendar days). See DECISIONS.md D-036.
 */

export const GUARANTEE = {
  weeks: 4,
  minDaysPerWeek: 5,
  /** A rise smaller than this many points counts as "no rise". */
  riseThresholdPoints: 2,
  minScoredAttemptsPerEndWeek: 3,
} as const;

export type ScoredPoint = { day: string; overall: number }; // day = "YYYY-MM-DD" in India time

export type GuaranteeCheck = {
  eligible: boolean;
  weeklyPracticeDays: number[];
  startAvg: number | null;
  endAvg: number | null;
  reasons: string[];
};

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Week k (0 = the week ending on `today`, 3 = the oldest of the four). Returns the inclusive day range. */
function weekRange(today: string, k: number): [string, string] {
  const end = addDays(today, -7 * k);
  const start = addDays(end, -6);
  return [start, end];
}

export function evaluateGuarantee(input: { today: string; practiceDays: string[]; scored: ScoredPoint[] }): GuaranteeCheck {
  const reasons: string[] = [];
  const practice = new Set(input.practiceDays);
  const weeklyPracticeDays: number[] = [];
  const weeks = GUARANTEE.weeks;

  for (let k = weeks - 1; k >= 0; k--) {
    const [start, end] = weekRange(input.today, k);
    let days = 0;
    for (let d = start; d <= end; d = addDays(d, 1)) if (practice.has(d)) days++;
    weeklyPracticeDays.push(days);
  }
  // weeklyPracticeDays is ordered oldest first.
  if (weeklyPracticeDays.some((n) => n < GUARANTEE.minDaysPerWeek)) {
    reasons.push(`Practise at least ${GUARANTEE.minDaysPerWeek} days in each of the last ${weeks} weeks.`);
  }

  const avgIn = (k: number): number | null => {
    const [start, end] = weekRange(input.today, k);
    const inWeek = input.scored.filter((s) => s.day >= start && s.day <= end);
    if (inWeek.length === 0) return null;
    return inWeek.reduce((a, s) => a + s.overall, 0) / inWeek.length;
  };
  const startAvg = avgIn(weeks - 1);
  const endAvg = avgIn(0);
  const endCount = input.scored.filter((s) => {
    const [start, end] = weekRange(input.today, 0);
    return s.day >= start && s.day <= end;
  }).length;

  if (startAvg === null || endAvg === null || endCount < GUARANTEE.minScoredAttemptsPerEndWeek) {
    reasons.push(`Record at least ${GUARANTEE.minScoredAttemptsPerEndWeek} scored answers in the latest week and in the first week.`);
  } else if (endAvg - startAvg >= GUARANTEE.riseThresholdPoints) {
    reasons.push("Your Speaking Score has risen, so no free month is due.");
  }

  return {
    eligible: reasons.length === 0,
    weeklyPracticeDays,
    startAvg: startAvg === null ? null : Math.round(startAvg * 10) / 10,
    endAvg: endAvg === null ? null : Math.round(endAvg * 10) / 10,
    reasons,
  };
}

/** India calendar day for a timestamp. */
export function istDay(ts: Date | string): string {
  const d = typeof ts === "string" ? new Date(ts) : ts;
  return new Date(d.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
