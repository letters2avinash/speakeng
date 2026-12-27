/** Free-tier limits. Plans in the database can raise them (see plans and entitlements). */
export const FREE_DAILY_SPEAKING_ATTEMPTS = 15;

/** Start of the current India calendar day, as an ISO timestamp in UTC. */
export function istDayStartIso(now: Date = new Date()): string {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MS).toISOString();
}

export function withinDailyLimit(usedToday: number, limit = FREE_DAILY_SPEAKING_ATTEMPTS): boolean {
  return usedToday < limit;
}
