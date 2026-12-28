"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

/** Turns the learner's public speaking profile on or off. Off by default. Never for minors. */
export async function setSpeakingPublicAction(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me) return;
  const on = formData.get("on") === "true";
  const supabase = await createServerSupabase();
  await supabase.rpc("set_speaking_public", { p_on: on });
  revalidatePath("/account");
}

/** Shares or unshares one of the learner's own attempts. */
export async function setAttemptSharedAction(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me) return;
  const attempt = String(formData.get("attempt") ?? "");
  const shared = formData.get("shared") === "true";
  const supabase = await createServerSupabase();
  await supabase.rpc("set_attempt_shared", { p_attempt: attempt, p_shared: shared });
  revalidatePath("/account");
}

/** Connects with another learner: sends a request and a report to them. */
export async function connectAction(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me) return;
  const to = String(formData.get("to") ?? "");
  const supabase = await createServerSupabase();
  await supabase.rpc("connect_report", { p_to: to });
  revalidatePath("/speak", "layout");
}
