"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

export type ModResult = { ok: true } | { ok: false; message: string };
const TABLES = { post: "posts", comment: "comments", message: "messages" } as const;

/** Staff act on a reported item. Each action is written to moderation_actions (RLS: staff only). */
export async function moderateAction(input: { reportId: string; targetType: "post" | "comment" | "message" | "profile"; targetId: string; action: "hide" | "restore" | "delete" | "warn" | "dismiss"; note: string }): Promise<ModResult> {
  const me = await getCurrentProfile();
  if (!me || !["admin", "moderator"].includes(me.role)) return { ok: false, message: "Not allowed." };
  const supabase = await createServerSupabase();
  const note = input.note.slice(0, 300);

  if (input.action === "hide" || input.action === "restore") {
    if (input.targetType === "profile") return { ok: false, message: "Profiles cannot be hidden. Use warn or delete." };
    const { error } = await supabase.from(TABLES[input.targetType]).update({ hidden: input.action === "hide" }).eq("id", input.targetId);
    if (error) return { ok: false, message: "Could not update the item." };
  }
  if (input.action === "delete" && input.targetType !== "profile") {
    const { error } = await supabase.from(TABLES[input.targetType]).update({ deleted_at: new Date().toISOString(), hidden: true }).eq("id", input.targetId);
    if (error) return { ok: false, message: "Could not delete the item." };
  }
  if (input.action !== "dismiss") {
    await supabase.from("moderation_actions").insert({ actor_id: me.id, target_type: input.targetType, target_id: input.targetId, action: input.action, note });
  }
  await supabase.from("reports").update({
    status: input.action === "dismiss" ? "dismissed" : "actioned",
    handled_by: me.id,
    handled_at: new Date().toISOString(),
  }).eq("id", input.reportId);
  revalidatePath("/admin/moderation");
  return { ok: true };
}
