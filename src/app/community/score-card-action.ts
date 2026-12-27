"use server";

import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

export type CardResult = { ok: true; cardId: string } | { ok: false; message: string };

/** Creates the share record for a scored, non-demo attempt the learner owns. The image is generated on request. */
export async function createScoreCardAction(attemptId: string): Promise<CardResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to share." };
  const supabase = await createServerSupabase();
  const { data: attempt } = await supabase.from("speaking_attempts").select("id, status").eq("id", attemptId).maybeSingle();
  if (!attempt || attempt.status !== "scored") return { ok: false, message: "Score an answer first." };
  const admin = createServiceSupabase();
  const { data: score } = await admin.from("speaking_scores").select("is_mock").eq("attempt_id", attemptId).maybeSingle();
  if (!score || score.is_mock) return { ok: false, message: "Demo scores cannot be shared." };
  const { data: existing } = await admin.from("score_cards").select("id").eq("attempt_id", attemptId).maybeSingle();
  if (existing) return { ok: true, cardId: existing.id as string };
  const { data, error } = await admin
    .from("score_cards")
    .insert({ user_id: me.id, attempt_id: attemptId, image_path: `generated:${attemptId}` })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: "We could not create the card." };
  return { ok: true, cardId: data.id as string };
}
