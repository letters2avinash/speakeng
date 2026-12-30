import Link from "next/link";
import { BRAND } from "@/lib/config/site";
import { translate } from "@/lib/i18n";
import type { LocaleCode } from "@/lib/i18n/locales";
import { supabaseConfigured } from "@/lib/env";
import { createServiceSupabase } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import { AuthNav } from "./auth-nav";
import { BrandMark } from "./brand-mark";
import { LanguageSwitcher } from "./language-switcher";
import { SiteMenu } from "./site-menu";

const NAV = [
  { href: "/learn", key: "nav.learn" },
  { href: "/speak", key: "nav.speak" },
  { href: "/reading", key: "nav.reading" },
  { href: "/leaderboard", key: "nav.leaderboard" },
  { href: "/live", key: "nav.live" },
  { href: "/community", key: "nav.community" },
  { href: "/pricing", key: "nav.pricing", webOnly: true },
] as const;

/** Speaking topics for the header dropdown. Empty if the database is not connected. */
const speakTopics = unstable_cache(
  async (): Promise<{ slug: string; name: string }[]> => {
    if (!supabaseConfigured()) return [];
    const supabase = createServiceSupabase();
    const { data } = await supabase
      .from("speaking_task_types")
      .select("slug, name")
      .eq("is_active", true)
      .order("sort_order");
    return data ?? [];
  },
  ["speak-topics"],
  { revalidate: 3600 },
);

export async function SiteHeader({ locale }: { locale: LocaleCode }) {
  const t = (k: string) => translate(locale, k);
  const topics = await speakTopics();
  const menuItems = NAV.map((item) => ({ href: item.href, label: t(item.key), webOnly: "webOnly" in item && item.webOnly }));
  return (
    <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-ink-950">
          <BrandMark />
          <span className="text-lg">{BRAND.name}</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher current={locale} label={t("nav.language")} />
          <AuthNav labels={{ dashboard: t("nav.dashboard"), signOut: t("nav.signOut"), signIn: t("nav.signIn") }} />
          <SiteMenu items={menuItems} topics={topics} speakHref="/speak" topicsLabel={t("nav.speak")} />
        </div>
      </div>
    </header>
  );
}
