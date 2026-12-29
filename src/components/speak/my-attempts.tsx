import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

type Row = {
  id: string;
  created_at: string;
  audio_path: string;
  speaking_scores: { overall: number; clarity: number; fluency: number; grammar: number } | Array<{ overall: number; clarity: number; fluency: number; grammar: number }> | null;
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

/** Every scored attempt the learner has made on this question, newest first, with score and audio. */
export async function MyAttempts({ questionId }: { questionId: string }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("speaking_attempts")
    .select("id, created_at, audio_path, speaking_scores(overall, clarity, fluency, grammar)")
    .eq("question_id", questionId)
    .eq("status", "scored")
    .order("created_at", { ascending: false })
    .limit(20);
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return null;

  const admin = createServiceSupabase();
  const items = await Promise.all(
    rows.map(async (r) => {
      const { data: signed } = await admin.storage.from("speaking-audio").createSignedUrl(r.audio_path, 600);
      return { r, url: signed?.signedUrl ?? null };
    }),
  );

  return (
    <section className="mt-10" aria-labelledby="my-attempts">
      <h2 id="my-attempts" className="text-lg font-semibold">Your attempts on this question</h2>
      <ul className="mt-4 space-y-3">
        {items.map(({ r, url }) => {
          const s = one(r.speaking_scores);
          return (
            <li key={r.id} className="rounded-xl border border-ink-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-ink-700">{new Date(r.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</span>
                <span className="font-bold text-ink-950">Score {s?.overall ?? "–"}</span>
              </div>
              {url && <audio controls preload="none" src={url} className="mt-2 w-full" />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
