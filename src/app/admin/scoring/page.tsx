import { requireArea } from "@/lib/admin/guard";
import { createServiceSupabase } from "@/lib/supabase/server";
import { ScoreReview } from "./review";

export const metadata = { title: "Scoring review" };

export default async function ScoringPage() {
  await requireArea("scoring");
  const admin = createServiceSupabase();
  const { data } = await admin
    .from("speaking_scores")
    .select("attempt_id, overall, clarity, fluency, rhythm_stress, grammar, vocabulary, relevance, is_mock, review_status, review_note, created_at, speaking_attempts(user_id, duration_ms, mode, speaking_questions(prompt_text))")
    .order("created_at", { ascending: false })
    .limit(60);
  const rows = (data ?? []).map((s) => {
    const a = s.speaking_attempts as unknown as { user_id: string; duration_ms: number; mode: string; speaking_questions: { prompt_text: string } | null } | null;
    return { id: s.attempt_id as string, overall: s.overall as number, clarity: s.clarity as number, fluency: s.fluency as number, mock: s.is_mock as boolean, status: s.review_status as string, note: (s.review_note as string | null) ?? "", prompt: a?.speaking_questions?.prompt_text ?? "", seconds: Math.round((a?.duration_ms ?? 0) / 1000), mode: a?.mode ?? "standard", at: s.created_at as string };
  });
  return (
    <section>
      <h1 className="text-2xl font-bold">Scoring review</h1>
      <p className="mt-1 text-sm text-ink-700">Check scores that look wrong. Flag a score to keep it for a closer look. Learners&apos; recordings are visible to staff only through this page.</p>
      <ScoreReview rows={rows} />
    </section>
  );
}
