"use server";

import { redirect } from "next/navigation";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation/auth";
import { getCurrentProfile } from "@/lib/auth/session";

export type AccountState = { error?: string; saved?: boolean } | undefined;

export async function updateProfileAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const me = await getCurrentProfile();
  if (!me) redirect("/auth/sign-in?next=/account");
  const parsed = profileSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details" };
  const v = parsed.data;

  const patch: Record<string, unknown> = {
    display_name: v.displayName,
    bio: v.bio || null,
    handle: v.handle || null,
    preferred_vernacular: v.preferredVernacular || null,
  };
  // Minors cannot make their profile public. The database enforces this too.
  if (v.visibility && !me.is_minor) patch.visibility = v.visibility;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
  if (error) {
    return { error: error.message.includes("duplicate") ? "That handle is taken. Try another." : "We could not save. Please try again." };
  }
  return { saved: true };
}

/**
 * Removes every speaking recording the learner has made, and stops any clip from being shared.
 * Recordings are stored under the learner's own id, so this lists and deletes that folder.
 */
async function deleteSpeakingAudio(admin: ReturnType<typeof createServiceSupabase>, uid: string) {
  const bucket = admin.storage.from("speaking-audio");
  for (;;) {
    const { data } = await bucket.list(uid, { limit: 1000 });
    const names = (data ?? []).filter((f) => f.id).map((f) => `${uid}/${f.name}`);
    if (names.length === 0) break;
    const { error } = await bucket.remove(names);
    if (error) break;
  }
  await admin.from("speaking_attempts").update({ is_shared: false }).eq("user_id", uid);
}

/**
 * Deletes the learner's account. Profile content is anonymised and the login is removed.
 * Posts and messages are soft-deleted. Speaking recordings and attempts are removed.
 * This meets the erasure right under DPDP 2023, s.12, and Google Play's account deletion rule.
 */
export async function deleteAccountAction() {
  const me = await getCurrentProfile();
  if (!me) redirect("/auth/sign-in");
  const admin = createServiceSupabase();
  const now = new Date().toISOString();
  await admin.from("posts").update({ deleted_at: now, body: "" }).eq("author_id", me.id);
  await admin.from("messages").update({ deleted_at: now, body: "" }).eq("sender_id", me.id);
  // Voice recordings are personal data: remove the audio files and the attempts (scores and shares cascade).
  const { data: attempts } = await admin.from("speaking_attempts").select("audio_path").eq("user_id", me.id);
  const paths = (attempts ?? []).map((a) => a.audio_path).filter(Boolean);
  for (let i = 0; i < paths.length; i += 100) {
    await admin.storage.from("speaking-audio").remove(paths.slice(i, i + 100));
  }
  await admin.from("speaking_attempts").delete().eq("user_id", me.id);
  await admin
    .from("profiles")
    .update({ deleted_at: now, display_name: "Deleted learner", bio: null, handle: null, avatar_path: null, cover_path: null, visibility: "private" })
    .eq("id", me.id);
  await admin.from("audit_log").insert({ actor_id: me.id, action: "account.deleted", entity: "profiles", entity_id: me.id, meta: {} });
  await deleteSpeakingAudio(admin, me.id);
  await admin.auth.admin.deleteUser(me.id);
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
