"use server";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { istDayStartIso } from "@/lib/billing/limits";
import { entitlementFrom } from "@/lib/billing/entitlements";
import { scoreAttempt } from "@/lib/speech/pipeline";
import type { ScoringMode } from "@/lib/speech/types";
import { MAX_UPLOAD_BYTES } from "@/lib/audio/wav";
import { flag } from "@/lib/env";

export type SubmitResult =
  | { ok: true; attemptId: string; overall: number; band: string; isMock: boolean; feedback: unknown }
  | { ok: false; error: string };

const ERROR_TEXT: Record<string, string> = {
  BAD_AUDIO: "We could not read that recording. Please record again.",
  AUDIO_MISSING: "The upload did not arrive. Check your connection and try again.",
  ENGINE_UNAVAILABLE: "Our scoring is taking a short break. Your recording is safe. Please try again in a minute.",
  NOT_FOUND: "This question is no longer available.",
};

/**
 * Records an attempt after the browser has uploaded the WAV to the learner's own folder.
 * Checks: signed in, path belongs to the learner, size limit, daily cap, strict-mode switch.
 */
/** Practice answers allowed per topic per day (India time). */
export const PER_TOPIC_DAILY_CAP = 5;

export async function submitAttemptAction(input: {
  questionId: string;
  audioPath: string;
  durationMs: number;
  bytes: number;
  mode: ScoringMode;
}): Promise<SubmitResult> {
  const me = await getCurrentProfile();
  if (!me) redirect("/auth/sign-in?next=/speak");
  if (!input.audioPath.startsWith(`${me.id}/`) || input.audioPath.includes("..")) return { ok: false, error: "Invalid upload." };
  if (input.bytes <= 0 || input.bytes > MAX_UPLOAD_BYTES) return { ok: false, error: "That recording is too large. Keep answers shorter." };
  if (input.mode === "strict" && !flag("SPEECH_STRICT_MODE_ENABLED", true)) return { ok: false, error: "Strict mode is not available right now." };

  const supabase = await createServerSupabase();
  const { data: subs } = await supabase.from("subscriptions").select("plan_id, status, current_period_end, plans(access_tier)").eq("user_id", me.id);
  const ent = entitlementFrom(
    (subs ?? []).map((s) => ({
      plan_id: s.plan_id as string,
      status: s.status as string,
      current_period_end: s.current_period_end as string,
      access_tier: ((s.plans as unknown as { access_tier: "plus" | "programme" } | null)?.access_tier ?? "plus"),
    })),
  );
  if (input.mode === "strict" && !ent.limits.strictMode) return { ok: false, error: "Strict mode is part of SpeakEng Plus." };
  const { count } = await supabase
    .from("speaking_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", me.id)
    .gte("created_at", istDayStartIso());
  if ((count ?? 0) >= ent.limits.dailySpeakingAttempts) {
    return { ok: false, error: ent.tier === "free" ? "You have used today's free practice. Come back tomorrow, or upgrade for more practice." : "You have used today's practice. Come back tomorrow." };
  }
  if (ent.limits.monthlySpeakingAttempts !== null) {
    const { count: monthCount } = await supabase
      .from("speaking_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", me.id)
      .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString());
    if ((monthCount ?? 0) >= ent.limits.monthlySpeakingAttempts) {
      return { ok: false, error: "You have reached this month's practice limit. It resets on a rolling 30-day basis." };
    }
  }

  const { data: question } = await supabase
    .from("speaking_questions")
    .select("id, task_type_id")
    .eq("id", input.questionId)
    .maybeSingle();
  if (!question) return { ok: false, error: ERROR_TEXT.NOT_FOUND! };

  // Cap per topic: each speaking topic, including Pronunciation Manual, gets this many attempts per day.
  const { count: topicCount } = await supabase
    .from("speaking_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", me.id)
    .eq("task_type_id", question.task_type_id)
    .gte("created_at", istDayStartIso());
  if ((topicCount ?? 0) >= PER_TOPIC_DAILY_CAP) {
    return { ok: false, error: `You have used today's ${PER_TOPIC_DAILY_CAP} practice answers for this topic. Try another topic, or come back tomorrow.` };
  }

  const { data: attempt, error } = await supabase
    .from("speaking_attempts")
    .insert({
      user_id: me.id,
      question_id: question.id,
      task_type_id: question.task_type_id,
      audio_path: input.audioPath,
      mime_type: "audio/wav",
      duration_ms: Math.max(1, Math.round(input.durationMs)),
      bytes: input.bytes,
      mode: input.mode,
    })
    .select("id")
    .single();
  if (error || !attempt) return { ok: false, error: "We could not save your attempt. Please try again." };

  const outcome = await scoreAttempt(attempt.id, input.mode);
  if (!outcome.ok) return { ok: false, error: ERROR_TEXT[outcome.code] ?? ERROR_TEXT.ENGINE_UNAVAILABLE! };
  return { ok: true, attemptId: outcome.attemptId, overall: outcome.overall, band: outcome.band, isMock: outcome.isMock, feedback: outcome.feedback };
}
