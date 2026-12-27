import { describe, expect, it } from "vitest";
import { translate, missingKeys } from "@/lib/i18n";
import { isLocaleCode, LOCALES } from "@/lib/i18n/locales";

describe("i18n", () => {
  it("returns the translation for the requested locale", () => {
    expect(translate("hi", "nav.learn")).toBe("सीखें");
  });

  it("falls back to English when a locale has no file or key", () => {
    expect(translate("ta", "nav.learn")).toBe("Learn");
  });

  it("returns the key itself when the key is unknown", () => {
    expect(translate("en", "no.such.key")).toBe("no.such.key");
  });

  it("interpolates variables", () => {
    expect(translate("en", "nav.home", { x: 1 })).toBe("Home");
  });

  it("reports keys missing from a locale file", () => {
    expect(missingKeys("en")).toEqual([]);
    expect(missingKeys("ta").length).toBeGreaterThan(0);
  });

  it("validates locale codes", () => {
    expect(isLocaleCode("hi")).toBe(true);
    expect(isLocaleCode("fr")).toBe(false);
    expect(LOCALES.length).toBe(13);
  });
});
