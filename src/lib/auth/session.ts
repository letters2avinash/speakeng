import "server-only";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/env";

export type CurrentProfile = {
  id: string;
  display_name: string;
  handle: string | null;
  bio: string | null;
  role: "learner" | "team" | "moderator" | "admin";
  age_band: "13_17" | "18_plus";
  is_minor: boolean;
  speaking_public: boolean;
  consent_status: "not_required" | "pending" | "verified" | "revoked";
  visibility: "public" | "private";
  preferred_vernacular: string | null;
  ui_locale: string;
  streak_days: number;
};

/**
 * The signed-in profile, or null. Never throws for guests.
 * One database call: the database checks the login token itself (row security), so a forged
 * or expired token returns no row. This avoids a separate round trip to the login server.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  if (!supabaseConfigured()) return null;
  const supabase = await createServerSupabase();
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess.session?.user?.id;
  if (!uid) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, handle, bio, role, age_band, is_minor, speaking_public, consent_status, visibility, preferred_vernacular, ui_locale, streak_days")
    .eq("id", uid)
    .maybeSingle();
  if (error) return null;
  return (data as CurrentProfile | null) ?? null;
}

/** For pages that need a signed-in learner. Sends guests to sign-in, keeping the return path. */
export async function requireProfile(returnTo = "/dashboard"): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (profile) return profile;
  // Signed in but no profile yet (social sign-in): finish onboarding first.
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user) redirect("/onboarding");
  redirect(`/auth/sign-in?next=${encodeURIComponent(returnTo)}`);
}

export async function requireRole(roles: CurrentProfile["role"][], returnTo = "/"): Promise<CurrentProfile> {
  const profile = await requireProfile(returnTo);
  if (!roles.includes(profile.role)) redirect(returnTo);
  return profile;
}
