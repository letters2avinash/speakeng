import Link from "next/link";
import { requireProfile } from "@/lib/auth/session";
import { NOVELS } from "@/content/reading/novels";
import { readingStats } from "./actions";

export const metadata = { title: "Reading" };

export default async function ReadingPage() {
  const me = await requireProfile("/reading");
  const stats = await readingStats(me.id);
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

      <h2 className="mt-10 text-xl font-semibold">Novels</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {NOVELS.map((n) => (
          <li key={n.slug}>
            <Link href={`/reading/${n.slug}`} className="flex flex-col rounded-2xl border-2 border-ink-300 bg-white p-5 hover:border-ink-950">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{n.genre}</p>
              <p className="mt-1 text-lg font-bold">{n.title}</p>
              <p className="mt-1 text-sm text-ink-700">{n.blurb}</p>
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
