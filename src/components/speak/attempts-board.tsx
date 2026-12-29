import Link from "next/link";
import { connectAction } from "@/app/account/speaking-actions";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

type Row = {
  attempt_id: string;
  is_mine: boolean;
  created_at: string;
  overall: number;
  clarity: number;
  fluency: number;
  grammar: number;
  learner_id: string | null;
  audio_path: string | null;
  shared: boolean;
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "mine", label: "Mine" },
  { key: "others", label: "Others" },
] as const;

/** Scores on this question: mine and other adult learners'. Others are anonymous; audio only when shared. */
export async function AttemptsBoard({ questionId, basePath, filter, meIsPublic }: { questionId: string; basePath: string; filter: string; meIsPublic: boolean }) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("topic_attempts", { p_question: questionId });
  if (error) return <p className="mt-10 text-sm text-ink-600">Scores are not available right now.</p>;

  const all = (data ?? []) as Row[];
  const current = FILTERS.some((f) => f.key === filter) ? filter : "all";
  const rows = all.filter((r) => current === "all" || (current === "mine" ? r.is_mine : !r.is_mine));

  const admin = createServiceSupabase();
  const items = await Promise.all(
    rows.map(async (r) => {
      if (!r.audio_path) return { r, url: null as string | null };
      const { data: signed } = await admin.storage.from("speaking-audio").createSignedUrl(r.audio_path, 600);
      return { r, url: signed?.signedUrl ?? null };
    }),
  );

  const mine = all.filter((r) => r.is_mine);
  const best = mine.length ? Math.max(...mine.map((r) => r.overall)) : null;

  return (
    <section className="mt-10" aria-labelledby="attempts-board">
      <h2 id="attempts-board" className="text-lg font-semibold">Scores on this question</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`${basePath}${basePath.includes("?") ? "&" : "?"}f=${f.key}`}
            aria-current={current === f.key ? "true" : undefined}
            className={`inline-flex h-10 items-center rounded-full border-2 px-4 text-sm font-semibold ${current === f.key ? "border-ink-950 bg-ink-950 text-white" : "border-ink-300 bg-white text-ink-900 hover:border-ink-950"}`}
          >
            {f.label}
          </Link>
        ))}
      </div>
      <p className="mt-3 text-sm text-ink-700">
        {all.length} attempts{best !== null ? ` · your best on this question: ${best}` : ""}
      </p>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-ink-600">No attempts here yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map(({ r, url }) => (
            <li key={r.attempt_id} className="rounded-xl border-2 border-ink-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">{r.is_mine ? "You" : "Learner"}</span>
                <span className="text-ink-600">
                  {new Date(r.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
                </span>
                <span className="text-lg font-extrabold tabular-nums text-ink-950">{r.overall}</span>
              </div>
              {!r.is_mine && r.learner_id && meIsPublic && (
                <form action={connectAction} className="mt-2">
                  <input type="hidden" name="to" value={r.learner_id} />
                  <button className="min-h-9 rounded-lg border border-ink-950 px-4 text-sm font-semibold">Connect</button>
                </form>
              )}
              <p className="mt-1 text-xs text-ink-600">
                Clarity {r.clarity} · Fluency {r.fluency} · Grammar {r.grammar}
              </p>
              {url && <audio controls preload="none" src={url} className="mt-2 w-full" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
