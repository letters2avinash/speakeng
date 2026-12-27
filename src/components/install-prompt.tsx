"use client";

import { useEffect, useState } from "react";
import { translate } from "@/lib/i18n";
import { DEFAULT_LOCALE } from "@/lib/i18n/locales";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "speakeng_install_dismissed";

/** "Install app" banner. Shown only when the browser offers installation and the user has not dismissed it. */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);
  const t = (k: string) => translate(DEFAULT_LOCALE, k);

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY)) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (hidden || !evt) return null;

  return (
    <aside
      aria-label={t("install.title")}
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md flex-col gap-3 rounded-2xl bg-ink-950 p-4 text-white shadow-xl sm:flex-row sm:items-center"
    >
      <div className="flex-1">
        <p className="font-semibold">{t("install.title")}</p>
        <p className="text-sm text-ink-200">{t("install.body")}</p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg px-3 py-2 text-sm text-ink-200 hover:text-white"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, "1");
            setHidden(true);
          }}
        >
          {t("install.later")}
        </button>
        <button
          type="button"
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold"
          onClick={async () => {
            await evt.prompt();
            await evt.userChoice;
            setHidden(true);
          }}
        >
          {t("install.button")}
        </button>
      </div>
    </aside>
  );
}
