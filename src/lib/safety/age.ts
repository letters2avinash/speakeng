/**
 * Age policy. Pure functions, unit tested.
 * - Under 13: not served. Account creation is refused.
 * - 13 to 17: a minor. Parental consent is required; defaults are private and friends-only.
 * - 18 and over: adult.
 * See DECISIONS.md D-011.
 */

export type AgeBand = "13_17" | "18_plus";
export type AgeAnswer = "under_13" | "13_17" | "18_plus";

export const MIN_SERVED_AGE = 13;

export function ageToBand(age: number): AgeAnswer {
  if (!Number.isInteger(age) || age < 0 || age > 120) throw new RangeError("age out of range");
  if (age < MIN_SERVED_AGE) return "under_13";
  if (age < 18) return "13_17";
  return "18_plus";
}

export function isMinor(band: AgeBand): boolean {
  return band === "13_17";
}

/** Only these features are allowed for a minor before guardian consent is verified. */
export function minorFeatureSet(consentVerified: boolean) {
  return {
    learn: true,
    speak: true,
    leaderboard: true, // shown as "Young learner"
    liveSessions: consentVerified,
    post: consentVerified,
    message: consentVerified,
    friendsOnlyPosts: true,
    publicProfile: false,
  } as const;
}
