import Link from "next/link";
import { requireProfile } from "@/lib/auth/session";
import { NOVELS } from "@/content/reading/novels";
import { readingStats } from "./actions";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Reading" };

export default async function ReadingPage() {
  const me = await requireProfile("/reading");
  const stats = await readingStats(me.id);
  const supabase = await createServerSupabase();
  const { data: latest } = await supabase.from("news_items").select("day").order("day", { ascending: false }).limit(1).maybeSingle();
  const { data: items } = latest
    ? await supabase.from("news_items").select("id, kind, title, words, source_name").eq("day", latest.day).order("kind").order("slug")
    : { data: [] };
  const groups = [
    { kind: "national", label: "National news" },
    { kind: "international", label: "International news" },
    { kind: "editorial", label: "Editorials (AI-written)" },
  ];
  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold">Reading</h1>
      <p className="mt-2 text-ink-700">Read at your own speed. Your place is saved, so you can pick up where you left off.</p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="News read" value={stats.news} />
        <Stat label="Novels read" value={stats.novels} />
        <Stat label="Chapters read" value={stats.chapters} />
        <Stat label="Words read" value={stats.words.toLocaleString("en-IN")} />
        <Stat label="Average speed" value={`${stats.avgWpm} wpm`} />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/fill" className="flex h-11 items-center justify-center rounded-xl border-2 border-ink-950 bg-ink-950 px-4 text-sm font-semibold text-white">Fill in the blanks practice</Link>
      </div>

      <h2 className="mt-10 text-xl font-semibold">Today&apos;s news and editorials</h2>
      {(items ?? []).length === 0 ? (
        <p className="mt-3 text-sm text-ink-700">Today&apos;s stories are not ready yet. They are prepared each morning.</p>
      ) : (
        groups.map((g) => {
          const list = (items ?? []).filter((i) => i.kind === g.kind);
          if (list.length === 0) return null;
          return (
            <div key={g.kind} className="mt-5">
              <p className="text-sm font-bold text-ink-700">{g.label}</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {list.map((i) => (
                  <li key={i.id}>
                    <Link href={`/reading/news/${i.id}`} className="flex h-auto min-h-12 items-center justify-between gap-3 rounded-xl border-2 border-ink-300 bg-white px-4 py-2 text-sm font-semibold hover:border-ink-950">
                      <span className="line-clamp-2">{i.title}</span>
                      <span className="shrink-0 text-xs text-ink-500">{i.words} words</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })
      )}

      <h2 className="mt-10 text-xl font-semibold">Novels</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {NOVELS.map((n) => (
          <li key={n.slug} className="flex">
            <Link href={`/reading/${n.slug}`} className="flex w-full flex-col rounded-2xl border-2 border-ink-300 bg-white p-5 hover:border-ink-950">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{n.genre}</p>
              <p className="mt-1 text-lg font-bold">{n.title}</p>
              <p className="mt-1 flex-1 text-sm text-ink-700">{n.blurb}</p>
              <p className="mt-3 text-xs text-ink-500">{n.chapters.length} chapters</p>
              <span className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-ink-950 px-4 text-sm font-semibold text-white">Open novel</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-ink-50 p-4">
      <p className="text-xs text-ink-600">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}
