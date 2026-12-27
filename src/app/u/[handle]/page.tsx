import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { ProfileActions } from "./profile-actions";

export default async function PublicProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const supabase = await createServerSupabase();
  const { data: p } = await supabase
    .from("profiles")
    .select("id, display_name, handle, bio, level, is_minor, visibility, streak_days")
    .eq("handle", handle.toLowerCase())
    .is("deleted_at", null)
    .maybeSingle();
  if (!p) notFound();
  const me = await getCurrentProfile();
  const isOwner = me?.id === p.id;
  // Profiles that are private are shown only to friends (RLS already hides them from others).
  const { count: followers } = await supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", p.id);
  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold">{p.display_name}</h1>
      <p className="mt-1 text-sm text-ink-500">@{p.handle} · {p.level} · {p.streak_days}-day streak · {followers ?? 0} followers</p>
      {p.bio && <p className="mt-4 text-ink-800">{p.bio}</p>}
      {!isOwner && me && <div className="mt-6"><ProfileActions userId={p.id} /></div>}
    </section>
  );
}
