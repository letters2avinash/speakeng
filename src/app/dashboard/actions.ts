"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { evaluateGuarantee, istDay, type ScoredPoint } from "@/lib/progress/guarantee";

export type GuaranteeRequest = { ok: true; message: string } | { ok: false; message: string };

/** Learner asks for the progress guarantee. Eligibility is checked on the server with the learner's own data. */
export async function requestGuaranteeAction(): Promise<GuaranteeRequest> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createServerSupabase();
  const admin = createServiceSupabase();

  const { data: pending } = await admin.from("progress_guarantee_claims").select("id").eq("user_id", me.id).eq("status", "pending").maybeSingle();
  if (pending) return { ok: false, message: "Your claim is already with the team." };

  const today = istDay(new Date());
  const since = new Date(Date.now() - 40 * 86400000).toISOString();
  const { data: practice } = await supabase.from("daily_practice").select("practice_date").eq("user_id", me.id).gte("practice_date", istDay(since));
  const { data: attempts } = await supabase
    .from("speaking_attempts")
    .select("created_at, speaking_scores(overall, is_mock)")
    .eq("user_id", me.id)
    .eq("status", "scored")
    .gte("created_at", since);

  const scored: ScoredPoint[] = (attempts ?? [])
    .flatMap((a) => {
      const raw = a.speaking_scores as unknown as { overall: number; is_mock: boolean } | Array<{ overall: number; is_mock: boolean }> | null;
      const s = Array.isArray(raw) ? raw : raw ? [raw] : [];
      return s.filter((x) => !x.is_mock).map((x) => ({ day: istDay(a.created_at as string), overall: x.overall }));
    });

  const check = evaluateGuarantee({
    today,
    practiceDays: (practice ?? []).map((p) => String(p.practice_date)),
    scored,
  });
  if (!check.eligible) return { ok: false, message: check.reasons[0] ?? "Not eligible yet." };

  const { error } = await admin.from("progress_guarantee_claims").insert({
    user_id: me.id,
    evidence: { checked_on: today, weekly_practice_days: check.weeklyPracticeDays, start_avg: check.startAvg, end_avg: check.endAvg },
  });
  if (error) return { ok: false, message: "We could not file your claim. Please try again." };
  await admin.from("audit_log").insert({ actor_id: me.id, action: "guarantee.claimed", entity: "progress_guarantee_claims", meta: {} });
  revalidatePath("/dashboard");
  return { ok: true, message: "Claim sent. Our team reviews it and will confirm your free month." };
}
