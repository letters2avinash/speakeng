/** What a learner may use right now, from their subscriptions (pure, unit tested). */

export type SubRow = { plan_id: string; status: string; current_period_end: string; access_tier: "plus" | "programme" };
export type Tier = "free" | "plus" | "programme";

/**
 * Caps protect margin: each scored answer costs about one US cent (D-031), so a learner who maxes out must stay near the price.
 * monthlySpeakingAttempts is a rolling 30-day ceiling. Null means no monthly ceiling.
 */
export const LIMITS = {
  free: { dailySpeakingAttempts: 5, monthlySpeakingAttempts: null, strictMode: false, allCourses: false },
  plus: { dailySpeakingAttempts: 20, monthlySpeakingAttempts: 150, strictMode: true, allCourses: true },
  programme: { dailySpeakingAttempts: 20, monthlySpeakingAttempts: 150, strictMode: true, allCourses: true },
} as const;

export function entitlementFrom(subs: SubRow[], now: Date = new Date()) {
  const active = subs.filter((s) => s.status === "active" && new Date(s.current_period_end).getTime() > now.getTime());
  let tier: Tier = "free";
  if (active.some((s) => s.access_tier === "programme")) tier = "programme";
  else if (active.some((s) => s.access_tier === "plus")) tier = "plus";
  return { tier, limits: LIMITS[tier] };
}

/** Whether the tier unlocks a course's access tier. Free courses are always open. */
export function courseOpen(courseTier: "free" | "plus" | "programme", tier: Tier): boolean {
  if (courseTier === "free") return true;
  return tier === "plus" || tier === "programme";
}
