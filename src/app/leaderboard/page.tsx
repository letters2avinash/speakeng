import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Leaderboard" };

const WINDOWS = [
  { key: "all", label: "All time" },
  { key: "30d", label: "Last 30 days" },
  { key: "7d", label: "This week" },
] as const;

type Row = { rank: number; user_id: string; display_name: string; best_score?: number; avg_best?: number; attempts?: number; questions?: number };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const windowKey = WINDOWS.some((w) => w.key === sp.window) ? (sp.window as (typeof WINDOWS)[number]["key"]) : "all";
  const supabase = await createServerSupabase();
  const { data: tasks } = await supabase.from("speaking_task_types").select("id, slug, name").eq("is_active", true).order("sort_order");
  const taskSlug = sp.task ?? tasks?.[0]?.slug ?? "";
  const task = tasks?.find((t) => t.slug === taskSlug) ?? tasks?.[0];
  const { data: questions } = task
    ? await supabase.from("speaking_questions").select("id, prompt_text").eq("task_type_id", task.id).eq("is_active", true).order("sort_order").limit(60)
    : { data: [] as { id: string; prompt_text: string }[] };
  const questionId = sp.question && questions?.some((q) => q.id === sp.question) ? sp.question : questions?.[0]?.id;

  const isQuestionView = sp.view === "question";
  let rows: Row[] = [];
  if (isQuestionView && questionId) {
    const { data } = await supabase.rpc("question_leaderboard", { p_question: questionId, p_window: windowKey, p_limit: 50 });
    rows = (data ?? []) as Row[];
  } else if (!isQuestionView) {
    const { data } = await supabase.rpc("overall_leaderboard", { p_window: windowKey, p_limit: 50 });
    rows = (data ?? []) as Row[];
  }

  const base = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { view: isQuestionView ? "question" : "overall", window: windowKey, task: task?.slug, question: questionId, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    return `/leaderboard?${params.toString()}`;
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">Leaderboard</h1>
      <p className="mt-2 text-ink-700">Scores come from real assessments only. Learners under 18 appear as &ldquo;Young learner&rdquo;.</p>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Board">
        <Link href={base({ view: "overall", question: undefined })} role="tab" aria-selected={!isQuestionView} className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ${!isQuestionView ? "bg-ink-950 text-white" : "bg-ink-100"}`}>Overall</Link>
        <Link href={base({ view: "question" })} role="tab" aria-selected={isQuestionView} className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ${isQuestionView ? "bg-ink-950 text-white" : "bg-ink-100"}`}>Per question</Link>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Time window">
        {WINDOWS.map((w) => (
          <Link key={w.key} href={base({ window: w.key })} className={`min-h-11 rounded-full border px-4 py-2 text-sm ${windowKey === w.key ? "border-brand-600 text-brand-600" : "border-ink-200"}`}>{w.label}</Link>
        ))}
      </div>

      {isQuestionView && task && (
        <form className="mt-6 grid gap-3 md:grid-cols-2" method="get" action="/leaderboard">
          <input type="hidden" name="view" value="question" />
          <input type="hidden" name="window" value={windowKey} />
          <label className="text-sm">
            <span className="font-medium">Task</span>
            <select name="task" defaultValue={task.slug} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
              {tasks?.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="font-medium">Question</span>
            <select name="question" defaultValue={questionId} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
              {questions?.map((q) => <option key={q.id} value={q.id}>{q.prompt_text.slice(0, 90)}</option>)}
            </select>
          </label>
          <button className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white md:col-span-2 md:w-fit">Show board</button>
        </form>
      )}

      <div className="mt-8 overflow-x-auto rounded-2xl border border-ink-200">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{isQuestionView ? "Best scores for this question" : "Overall average of best scores"}</caption>
          <thead className="bg-ink-50 text-ink-500">
            <tr>
              <th scope="col" className="px-4 py-3">Rank</th>
              <th scope="col" className="px-4 py-3">Learner</th>
              <th scope="col" className="px-4 py-3 text-right">{isQuestionView ? "Best score" : "Average of best"}</th>
              <th scope="col" className="px-4 py-3 text-right">{isQuestionView ? "Attempts" : "Questions"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user_id} className="border-t border-ink-100">
                <td className="px-4 py-3 font-semibold tabular-nums">{r.rank}</td>
                <td className="px-4 py-3">{r.display_name}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{isQuestionView ? r.best_score : Number(r.avg_best).toFixed(1)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{isQuestionView ? r.attempts : r.questions}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-ink-700">
                  {isQuestionView ? "No scores yet for this question in this window." : "Score answers on three different questions to appear here."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
