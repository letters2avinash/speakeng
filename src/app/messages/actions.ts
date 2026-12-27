"use server";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

export type GroupState = { ok: boolean; message: string } | undefined;

export async function createGroupAction(_prev: GroupState, formData: FormData): Promise<GroupState> {
  const me = await getCurrentProfile();
  if (!me) redirect("/auth/sign-in?next=/messages");
  const title = String(formData.get("title") ?? "").trim();
  const handles = String(formData.get("handles") ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (handles.length === 0 || handles.length > 11) return { ok: false, message: "Add between 1 and 11 handles." };
  const supabase = await createServerSupabase();
  const { data: people } = await supabase.from("profiles").select("id, handle").in("handle", handles);
  const found = new Set((people ?? []).map((p) => p.handle));
  const missing = handles.filter((h) => !found.has(h));
  if (missing.length) return { ok: false, message: `Could not find: ${missing.join(", ")}` };
  const { data, error } = await supabase.rpc("create_group", { p_title: title, p_members: (people ?? []).map((p) => p.id) });
  if (error || !data) return { ok: false, message: error?.message.includes("MESSAGING_NOT_ALLOWED") ? "You cannot add some of these learners." : "We could not create the group." };
  redirect(`/messages/${data}`);
}
