import { createServerSupabase } from "@/lib/supabase/server";
import { setAttemptSharedAction, setSpeakingPublicAction } from "./speaking-actions";

/** Your speaking history. Sharing is off until you turn it on, and minors cannot make it public. */
export async function SpeakingHistory({ userId, isMinor, isPublic }: { userId: string; isMinor: boolean; isPublic: boolean }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("speaking_attempts")
    .select("id, is_shared, created_at, questions:speaking_questions(prompt_text), speaking_scores(overall)")
    .eq("user_id", userId)
    .eq("status", "scored")
    .order("created_at", { ascending: false })
    .limit(30);
  const rows = (data ?? []) as unknown as {
    id: string;
    is_shared: boolean;
    created_at: string;
    questions: { prompt_text: string } | { prompt_text: string }[] | null;
    speaking_scores: { overall: number } | { overall: number }[] | null;
  }[];
  const score = (v: { overall: number } | { overall: number }[] | null) => (Array.isArray(v) ? v[0]?.overall : v?.overall);
  const prompt = (v: { prompt_text: string } | { prompt_text: string }[] | null) => (Array.isArray(v) ? v[0]?.prompt_text : v?.prompt_text) ?? "";

  return (
    <section className="mt-12 border-t border-ink-200 pt-8" aria-labelledby="speaking-history">
      <h2 id="speaking-history" className="font-semibold">Speaking history and sharing</h2>
      {isMinor ? (
        <p className="mt-2 text-sm text-ink-700">Your speaking history stays private. Learners under 18 cannot share it or connect with others.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-700">
            Off by default. When your speaking profile is on, other learners can hear the answers you choose to share, see their scores, and connect with you.
          </p>
          <form action={setSpeakingPublicAction} className="mt-3">
            <input type="hidden" name="on" value={isPublic ? "false" : "true"} />
            <button className="min-h-11 rounded-lg border border-ink-950 px-4 text-sm font-semibold">
              {isPublic ? "Turn off my public speaking profile" : "Make my speaking profile public"}
            </button>
          </form>
        </>
      )}
      {rows.length > 0 && (
        <ul className="mt-4 space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-200 p-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{score(r.speaking_scores) ?? "–"}</span> · {prompt(r.questions).slice(0, 70)}
              </span>
              {!isMinor && isPublic && (
                <form action={setAttemptSharedAction}>
                  <input type="hidden" name="attempt" value={r.id} />
                  <input type="hidden" name="shared" value={r.is_shared ? "false" : "true"} />
                  <button className="min-h-9 rounded-lg border border-ink-300 px-3 font-semibold">
                    {r.is_shared ? "Shared · stop sharing" : "Share this answer"}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
