"use client";

import { createBrowserSupabase } from "@/lib/supabase/browser";

/** Shown only when Google sign-in is switched on (NEXT_PUBLIC_GOOGLE_SIGNIN=true). */
export function GoogleButton({ next }: { next: string }) {
  if (process.env.NEXT_PUBLIC_GOOGLE_SIGNIN !== "true") return null;
  return (
    <button
      type="button"
      onClick={async () => {
        const supabase = createBrowserSupabase();
        await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
        });
      }}
      className="min-h-10 w-full rounded-xl border border-ink-300 bg-white px-4 py-3 font-semibold"
    >
      Continue with Google
    </button>
  );
}
