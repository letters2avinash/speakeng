"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { minorFeatureSet } from "@/lib/safety/age";

export type LiveResult = { ok: true; message: string } | { ok: false; message: string };

export async function registerWebinarAction(webinarId: string): Promise<LiveResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to register." };
  if (me.is_minor && !minorFeatureSet(me.consent_status === "verified").liveSessions) {
    return { ok: false, message: "Live sessions open once your guardian confirms consent." };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("webinar_registrations").insert({ webinar_id: webinarId, user_id: me.id });
  if (error && !error.message.includes("duplicate")) return { ok: false, message: "We could not register you. Please try again." };
  revalidatePath("/live");
  return { ok: true, message: "You are registered. We will remind you before it starts." };
}

export async function unregisterWebinarAction(webinarId: string): Promise<LiveResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createServerSupabase();
  await supabase.from("webinar_registrations").delete().eq("webinar_id", webinarId).eq("user_id", me.id);
  revalidatePath("/live");
  return { ok: true, message: "Registration removed." };
}
