import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import type { LocaleCode } from "./locales";

export type MessageKey = keyof typeof en;
type Dict = Partial<Record<string, string>>;

/** Only locales that have a message file are loaded. Others use English. */
const DICTIONARIES: Partial<Record<LocaleCode, Dict>> = {
  en: en as Dict,
  hi: hi as Dict,
};

/**
 * Translate a key. Lookup order: requested locale, then English, then the key
 * itself, so a missing translation never renders a blank label.
 */
export function translate(locale: LocaleCode, key: string, vars?: Record<string, string | number>): string {
  const raw = DICTIONARIES[locale]?.[key] ?? (en as Dict)[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}

/** Keys present in English but missing from a locale file. Used by tests and the admin tools. */
export function missingKeys(locale: LocaleCode): string[] {
  const dict = DICTIONARIES[locale];
  if (!dict) return Object.keys(en);
  return Object.keys(en).filter((k) => !(k in dict));
}
