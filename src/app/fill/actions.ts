"use server";

import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

export type FillResult =
  | { ok: true; results: boolean[]; answers: string[]; score: number; total: number }
  | { ok: false; error: "SIGN_IN" | "BAD_ID" | "NOT_FOUND" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Scores a fill-in exercise on the server. The answers are read here and never sent to the browser. */
export async function checkFillAction(exerciseId: string, answers: string[]): Promise<FillResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, error: "SIGN_IN" };
  if (!UUID.test(exerciseId)) return { ok: false, error: "BAD_ID" };

  const admin = createServiceSupabase();
  const { data: rows } = await admin.from("fill_answers").select("blank_no, answer").eq("exercise_id", exerciseId).order("blank_no");
  if (!rows || rows.length === 0) return { ok: false, error: "NOT_FOUND" };

  const norm = (s: string) => s.trim().toLowerCase();
  const results = rows.map((r, i) => norm(String(answers[i] ?? "")) === norm(String(r.answer)));
  const score = results.filter(Boolean).length;

  const supabase = await createServerSupabase();
  await supabase.from("fill_attempts").insert({ user_id: me.id, exercise_id: exerciseId, score, total: rows.length });

  return { ok: true, results, answers: rows.map((r) => String(r.answer)), score, total: rows.length };
}
