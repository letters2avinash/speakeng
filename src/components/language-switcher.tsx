"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALES, LOCALE_COOKIE, type LocaleCode } from "@/lib/i18n/locales";

/** Switches the UI language. English stays on screen, so one vernacular choice is enough. */
export function LanguageSwitcher({ current, label }: { current: LocaleCode; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm text-ink-700">
      <span className="sr-only sm:not-sr-only">{label}</span>
      <select
        aria-label={label}
        className="rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-sm"
        value={current}
        disabled={pending}
        onChange={(e) => {
          document.cookie = `${LOCALE_COOKIE}=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
          start(() => router.refresh());
        }}
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native}
            {l.translated ? "" : " *"}
          </option>
        ))}
      </select>
    </label>
  );
}
