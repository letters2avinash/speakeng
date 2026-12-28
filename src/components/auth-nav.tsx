"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { signOutAction } from "@/app/auth/actions";
import { StreakPill } from "@/components/gamify/streak-pill";

/**
 * Shows the signed-in state in the header. It runs in the browser, so the header
 * (and every public page) can be cached and served from the edge.
 */
export function AuthNav({ labels }: { labels: { dashboard: string; signOut: string; signIn: string } }) {
  const [user, setUser] = useState<{ avatar: string | null; initial: string; id: string } | null | undefined>(undefined);
  const [streak, setStreak] = useState<number | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    const apply = (u: { id: string; email?: string | null; user_metadata?: Record<string, string | undefined> } | null | undefined) => {
      if (!u) return setUser(null);
      const meta = u.user_metadata ?? {};
      setUser({
        avatar: meta.avatar_url ?? meta.picture ?? null,
        initial: (meta.full_name ?? meta.name ?? u.email ?? "L").trim().charAt(0).toUpperCase(),
        id: u.id,
      });
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const supabase = createBrowserSupabase();
    supabase.from("profiles").select("streak_days").eq("id", user.id).maybeSingle().then(({ data }) => setStreak(data?.streak_days ?? 0));
  }, [user?.id]);

  if (user === undefined) return <span className="h-9 w-20" aria-hidden="true" />;

  if (!user) {
    return (
      <Link href="/auth/sign-in" className="rounded-lg bg-ink-950 px-3 py-2 text-sm font-semibold text-white hover:bg-ink-700">
        {labels.signIn}
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {streak !== null && <StreakPill days={streak} />}
      <Link href="/dashboard" aria-label={labels.dashboard} className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-sm font-semibold text-brand-600">
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar} alt="" width={36} height={36} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          user.initial
        )}
      </Link>
      <form action={signOutAction}>
        <button type="submit" className="min-h-9 rounded-lg border border-ink-200 px-3 text-sm text-ink-700 hover:border-ink-500">{labels.signOut}</button>
      </form>
    </div>
  );
}
