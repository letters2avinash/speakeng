import Link from "next/link";
import { BRAND } from "@/lib/config/site";
import { translate } from "@/lib/i18n";
import type { LocaleCode } from "@/lib/i18n/locales";
import { supabaseConfigured } from "@/lib/env";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import { signOutAction } from "@/app/auth/actions";
import { BrandMark } from "./brand-mark";
import { LanguageSwitcher } from "./language-switcher";
import { SpeakMenu } from "./speak/speak-menu";

const NAV = [
  { href: "/learn", key: "nav.learn" },
  { href: "/speak", key: "nav.speak" },
  { href: "/leaderboard", key: "nav.leaderboard" },
  { href: "/live", key: "nav.live" },
  { href: "/community", key: "nav.community" },
  { href: "/pricing", key: "nav.pricing" },
] as const;

/** Signed-in user shown in the header: Google avatar (or initial), a Dashboard link and Sign out. */
async function currentUser() {
  if (!supabaseConfigured()) return null;
  const supabase = await createServerSupabase();
  // Display only: reads the session cookie without a network call. Protected pages still verify the user.
  const { data } = await supabase.auth.getSession();
  if (!data.session?.user) return null;
  const user = data.session.user;
  const meta = user.user_metadata as { avatar_url?: string; picture?: string; full_name?: string; name?: string };
  return {
    avatar: meta.avatar_url ?? meta.picture ?? null,
    initial: (meta.full_name ?? meta.name ?? user.email ?? "L").trim().charAt(0).toUpperCase(),
  };
}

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
  const user = await currentUser();
  const topics = await speakTopics();
  const speakMenu = <SpeakMenu label={t("nav.speak")} topics={topics} />;
  return (
    <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-ink-950">
          <BrandMark />
          <span className="text-lg">{BRAND.name}</span>
        </Link>
        <nav aria-label="Main" className="ml-4 hidden items-center gap-5 text-sm text-ink-700 md:flex">
          {NAV.map((item) =>
            item.href === "/speak" ? (
              <span key={item.href}>{speakMenu}</span>
            ) : (
              <Link key={item.href} href={item.href} className="hover:text-ink-950">
                {t(item.key)}
              </Link>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <LanguageSwitcher current={locale} label={t("nav.language")} />
          {user ? (
            <div className="flex items-center gap-2">
              <Link href="/dashboard" aria-label={t("nav.dashboard")} className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-semibold text-brand-600">
                {user.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatar} alt="" width={40} height={40} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  user.initial
                )}
              </Link>
              <form action={signOutAction}>
                <button type="submit" className="min-h-10 rounded-lg border border-ink-200 px-3 text-sm text-ink-700 hover:border-ink-500">{t("nav.signOut")}</button>
              </form>
            </div>
          ) : (
            <Link
              href="/auth/sign-in"
              className="rounded-lg bg-ink-950 px-3 py-2 text-sm font-semibold text-white hover:bg-ink-700"
            >
              {t("nav.signIn")}
            </Link>
          )}
        </div>
      </div>
      <nav aria-label="Main mobile" className="flex gap-4 overflow-x-auto border-t border-ink-100 px-4 py-2 text-sm text-ink-700 md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="shrink-0 hover:text-ink-950">
            {t(item.key)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
