import { describe, it, expect } from "vitest";
import { ageToBand, minorFeatureSet, isMinor } from "@/lib/safety/age";
import { newConsentToken, tokenMatches, hashConsentToken, consentExpired } from "@/lib/safety/consent-token";
import { signUpSchema, profileSchema } from "@/lib/validation/auth";

describe("age bands", () => {
  it("refuses under 13", () => {
    expect(ageToBand(12)).toBe("under_13");
    expect(ageToBand(0)).toBe("under_13");
  });
  it("treats 13 to 17 as minors and 18 and over as adults", () => {
    expect(ageToBand(13)).toBe("13_17");
    expect(ageToBand(17)).toBe("13_17");
    expect(ageToBand(18)).toBe("18_plus");
    expect(isMinor("13_17")).toBe(true);
    expect(isMinor("18_plus")).toBe(false);
  });
  it("rejects impossible ages", () => {
    expect(() => ageToBand(-1)).toThrow(RangeError);
    expect(() => ageToBand(13.5)).toThrow(RangeError);
    expect(() => ageToBand(200)).toThrow(RangeError);
  });
});

describe("minor feature set", () => {
  it("opens social and live features only after consent", () => {
    const before = minorFeatureSet(false);
    const after = minorFeatureSet(true);
    expect(before).toMatchObject({ learn: true, speak: true, post: false, message: false, liveSessions: false });
    expect(after).toMatchObject({ post: true, message: true, liveSessions: true });
  });
  it("never allows a public profile for a minor", () => {
    expect(minorFeatureSet(true).publicProfile).toBe(false);
    expect(minorFeatureSet(false).publicProfile).toBe(false);
  });
});

describe("guardian consent tokens", () => {
  it("stores a hash, not the token", () => {
    const { token, hash } = newConsentToken();
    expect(hash).not.toContain(token);
    expect(hash).toBe(hashConsentToken(token));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("matches only the right token", () => {
    const { token, hash } = newConsentToken();
    expect(tokenMatches(token, hash)).toBe(true);
    expect(tokenMatches(token + "x", hash)).toBe(false);
  });
  it("tokens are unique", () => {
    const a = newConsentToken().token;
    const b = newConsentToken().token;
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });
  it("expires after the window", () => {
    const issued = new Date("2026-01-01T00:00:00Z");
    expect(consentExpired(new Date("2026-01-09T00:00:00Z"), new Date("2026-01-08T00:00:00Z"))).toBe(false);
    expect(consentExpired(issued, new Date("2026-01-02T00:00:00Z"))).toBe(true);
  });
});

describe("sign-up validation", () => {
  const base = { fullName: "Asha", email: "asha@example.test", password: "longenough", age: "19", acceptTerms: "on" };
  it("accepts an adult", () => {
    expect(signUpSchema.safeParse(base).success).toBe(true);
  });
  it("needs a guardian email for 13 to 17", () => {
    const r = signUpSchema.safeParse({ ...base, age: "15" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path[0]).toBe("guardianEmail");
    expect(signUpSchema.safeParse({ ...base, age: "15", guardianEmail: "parent@example.test" }).success).toBe(true);
  });
  it("requires terms and a long enough password", () => {
    expect(signUpSchema.safeParse({ ...base, acceptTerms: undefined }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, password: "short" }).success).toBe(false);
  });
  it("rejects unknown vernacular codes", () => {
    expect(signUpSchema.safeParse({ ...base, preferredVernacular: "fr" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, preferredVernacular: "hi" }).success).toBe(true);
  });
});

describe("profile validation", () => {
  it("enforces handle rules", () => {
    expect(profileSchema.safeParse({ displayName: "A", handle: "Bad Handle" }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: "A", handle: "good_handle" }).success).toBe(true);
    expect(profileSchema.safeParse({ displayName: "A", handle: "" }).success).toBe(true);
  });
});
