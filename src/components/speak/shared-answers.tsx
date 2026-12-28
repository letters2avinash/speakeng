import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { connectAction } from "@/app/account/speaking-actions";

type Row = {
  id: string;
  user_id: string;
  created_at: string;
  audio_path: string;
  profiles: { display_name: string } | { display_name: string }[] | null;
  speaking_scores: { overall: number; clarity: number; fluency: number; grammar: number } | { overall: number; clarity: number; fluency: number; grammar: number }[] | null;
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

/** Other learners' shared answers for one question, with scores and audio. Visibility is enforced by the database. */
export async function SharedAnswers({ questionId, meId, meIsPublic }: { questionId: string; meId: string; meIsPublic: boolean }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("speaking_attempts")
    .select("id, user_id, created_at, audio_path, profiles(display_name), speaking_scores(overall, clarity, fluency, grammar)")
    .eq("question_id", questionId)
    .eq("is_shared", true)
    .order("created_at", { ascending: false })
    .limit(20);
  const rows = (data ?? []) as unknown as Row[];

  const admin = createServiceSupabase();
  const withAudio = await Promise.all(
    rows.map(async (r) => {
      const { data: signed } = await admin.storage.from("speaking-audio").createSignedUrl(r.audio_path, 600);
      return { r, url: signed?.signedUrl ?? null };
    }),
  );

  return (
    <section className="mt-10" aria-labelledby="shared-answers">
      <h2 id="shared-answers" className="text-lg font-semibold">Answers shared by other learners</h2>
      {withAudio.length === 0 ? (
        <p className="mt-2 text-sm text-ink-700">No shared answers for this question yet. Share yours from your account to start the list.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {withAudio.map(({ r, url }) => {
            const p = one(r.profiles);
            const s = one(r.speaking_scores);
            const mine = r.user_id === meId;
            return (
              <li key={r.id} className="rounded-xl border border-ink-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{mine ? "You" : p?.display_name ?? "Learner"}</p>
                  <p className="text-sm text-ink-700">
                    Score <span className="font-bold text-ink-950">{s?.overall ?? "–"}</span>
                    {s ? ` · clarity ${s.clarity} · fluency ${s.fluency} · grammar ${s.grammar}` : ""}
                  </p>
                </div>
                {url ? (
                  <audio controls preload="none" src={url} className="mt-3 w-full" />
                ) : (
                  <p className="mt-2 text-sm text-ink-500">Audio unavailable.</p>
                )}
                {!mine && meIsPublic && (
                  <form action={connectAction} className="mt-3">
                    <input type="hidden" name="to" value={r.user_id} />
                    <button className="min-h-10 rounded-lg border border-ink-950 px-4 text-sm font-semibold">Connect</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
