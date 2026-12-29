"use server";

import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

/** Saves whether the learner thinks the score was accurate. Only for their own scored attempts. */
export async function scoreFeedbackAction(attemptId: string, verdict: "accurate" | "too_high" | "too_low"): Promise<boolean> {
  const me = await getCurrentProfile();
  if (!me) return false;
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return false;
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("score_feedback")
    .upsert({ attempt_id: attemptId, user_id: me.id, verdict }, { onConflict: "attempt_id,user_id" });
  return !error;
}
