/**
 * Supported UI locales. English is always the base and the fallback.
 * `translated` marks languages whose message file has been reviewed by a
 * native speaker. Untranslated languages fall back to English per key.
 */
export const LOCALES = [
  { code: "en", label: "English", native: "English", translated: true },
  { code: "hi", label: "Hindi", native: "हिन्दी", translated: false },
  { code: "bn", label: "Bengali", native: "বাংলা", translated: false },
  { code: "mr", label: "Marathi", native: "मराठी", translated: false },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી", translated: false },
  { code: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ", translated: false },
  { code: "or", label: "Odia", native: "ଓଡ଼ିଆ", translated: false },
  { code: "ta", label: "Tamil", native: "தமிழ்", translated: false },
  { code: "te", label: "Telugu", native: "తెలుగు", translated: false },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ", translated: false },
  { code: "ml", label: "Malayalam", native: "മലയാളം", translated: false },
  { code: "ur", label: "Urdu", native: "اردو", translated: false },
  { code: "as", label: "Assamese", native: "অসমীয়া", translated: false },
] as const;

export type LocaleCode = (typeof LOCALES)[number]["code"];
export const DEFAULT_LOCALE: LocaleCode = "en";
export const LOCALE_COOKIE = "speakeng_locale";

export function isLocaleCode(value: string | undefined | null): value is LocaleCode {
  return !!value && LOCALES.some((l) => l.code === value);
}

/** The vernacular language a learner picked (English is always shown too). */
export function vernacularLocales() {
  return LOCALES.filter((l) => l.code !== "en");
}
