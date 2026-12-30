import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { flag } from "@/lib/env";
import { providerChoice } from "@/lib/speech/pipeline";

export const metadata = { title: "Speaking lab" };

export default async function SpeakPage() {
  const supabase = await createServerSupabase();
  const { data: tasks } = await supabase.from("speaking_task_types").select("slug, name, description, prep_seconds, max_seconds").eq("is_active", true).order("sort_order");
  const choice = providerChoice();
  const demo = choice.pronunciation === "mock" || choice.judge === "mock";
  void flag;
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Speaking lab</h1>
      <p className="mt-2 max-w-2xl text-ink-700">Record your answer. You get a Speaking Score, the top fixes with the exact spot, and a model answer. Scores judge clarity, not your accent.</p>
      {demo && <p role="note" className="mt-4 rounded-lg bg-accent-100 p-3 text-sm">Demo scoring is on. Scores are generated for testing and are not real assessments.</p>}
      <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {(tasks ?? []).map((t) => (
          <li key={t.slug}>
            <Link href={`/speak/${t.slug}`} className="flex h-full flex-col rounded-2xl border border-ink-200 p-5 hover:border-brand-500">
              <h2 className="font-semibold">{t.name}</h2>
              <p className="mt-2 flex-1 text-sm text-ink-700">{t.description}</p>
              <p className="mt-4 text-xs text-ink-500">{t.prep_seconds > 0 ? `${t.prep_seconds}s prep · ` : ""}up to {t.max_seconds}s</p>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/fill" className="flex h-11 items-center justify-center rounded-xl border-2 border-ink-950 bg-ink-950 px-4 text-sm font-semibold text-white">Reading practice: fill in the blanks</Link>
        <Link href="/leaderboard" className="flex h-11 items-center justify-center rounded-xl border-2 border-ink-300 bg-white px-4 text-sm font-semibold text-ink-900 hover:border-ink-950">See the leaderboard</Link>
      </div>
    </section>
  );
}
