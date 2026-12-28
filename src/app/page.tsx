import Link from "next/link";
import { cookies } from "next/headers";
import { translate } from "@/lib/i18n";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocaleCode } from "@/lib/i18n/locales";

export default async function HomePage() {
  const jar = await cookies();
  const c = jar.get(LOCALE_COOKIE)?.value;
  const locale = isLocaleCode(c) ? c : DEFAULT_LOCALE;
  const t = (k: string) => translate(locale, k);

  const features = [
    { key: "home.feature.learn", title: "Learn" },
    { key: "home.feature.speak", title: "Speak" },
    { key: "home.feature.live", title: "Live" },
    { key: "home.feature.community", title: "Community" },
  ];

  return (
    <>
      <section className="bg-ink-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 md:py-28">
          <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-sm text-ink-200">
            Grammar · Vocabulary · Speaking
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">{t("home.title")}</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-200">{t("home.subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/auth/sign-in" className="min-h-10 rounded-xl bg-accent-500 px-6 py-3 font-semibold text-ink-950">
              {t("home.ctaStart")}
            </Link>
            <Link href="/speak" className="min-h-10 rounded-xl border border-white/30 px-6 py-3 font-semibold">
              {t("home.ctaSpeak")}
            </Link>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <article key={f.key} className="rounded-2xl border border-ink-200 p-5">
            <h2 className="font-semibold text-brand-600">{f.title}</h2>
            <p className="mt-2 text-sm text-ink-700">{t(f.key)}</p>
          </article>
        ))}
      </section>
    </>
  );
}
