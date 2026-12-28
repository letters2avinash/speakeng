"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { signOutAction } from "@/app/auth/actions";
import { StreakPill } from "@/components/gamify/streak-pill";

/**
 * Signed-in state in the header. The profile photo opens a panel with Profile, Settings,
 * Privacy, Download data and Sign out. It runs in the browser, so pages stay cacheable.
 */
export function AuthNav({ labels }: { labels: { dashboard: string; signOut: string; signIn: string } }) {
  const [user, setUser] = useState<{ avatar: string | null; initial: string; id: string; email: string } | null | undefined>(undefined);
  const [streak, setStreak] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    const apply = (u: { id: string; email?: string | null; user_metadata?: Record<string, string | undefined> } | null | undefined) => {
      if (!u) return setUser(null);
      const meta = u.user_metadata ?? {};
      setUser({
        avatar: meta.avatar_url ?? meta.picture ?? null,
        initial: (meta.full_name ?? meta.name ?? u.email ?? "L").trim().charAt(0).toUpperCase(),
        id: u.id,
        email: u.email ?? "",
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

  // Close the profile panel on an outside tap or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (user === undefined) return <span className="h-9 w-20" aria-hidden="true" />;

  if (!user) {
    return (
      <Link href="/auth/sign-in" className="rounded-lg bg-ink-950 px-3 py-2 text-sm font-semibold text-white hover:bg-ink-700">
        {labels.signIn}
      </Link>
    );
  }

  const linkCls = "flex h-10 items-center rounded-lg px-3 text-sm hover:bg-ink-50";

  return (
    <div className="flex items-center gap-2">
      {streak !== null && <StreakPill days={streak} />}
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Your profile menu"
          aria-expanded={open}
          className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-sm font-semibold text-brand-600 ring-2 ring-transparent hover:ring-brand-600"
        >
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" width={36} height={36} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            user.initial
          )}
        </button>
        {open && (
          <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-ink-200 bg-white p-2 shadow-lg">
            <p className="truncate px-3 pb-2 pt-1 text-xs text-ink-500">{user.email}</p>
            <Link href="/dashboard" onClick={() => setOpen(false)} className={linkCls}>{labels.dashboard}</Link>
            <Link href="/account" onClick={() => setOpen(false)} className={linkCls}>Profile</Link>
            <Link href="/account" onClick={() => setOpen(false)} className={linkCls}>Settings</Link>
            <Link href="/legal/privacy" onClick={() => setOpen(false)} className={linkCls}>Privacy</Link>
            <a href="/api/account/export" className={linkCls}>Download my data</a>
            <form action={signOutAction} className="mt-1 border-t border-ink-200 pt-1">
              <button type="submit" className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm font-semibold text-danger-600 hover:bg-danger-50">
                {labels.signOut}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
