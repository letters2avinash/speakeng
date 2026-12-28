import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { NOVELS } from "@/content/reading/novels";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function NovelPage({ params }: { params: Promise<{ novel: string }> }) {
  const { novel: slug } = await params;
  const novel = NOVELS.find((n) => n.slug === slug);
  if (!novel) notFound();
  await requireProfile(`/reading/${slug}`);
  const supabase = await createServerSupabase();
  const { data: mark } = await supabase.from("reading_progress").select("chapter_no").eq("novel_slug", slug).maybeSingle();
  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/reading" className="text-sm underline">All reading</Link>
      <h1 className="mt-3 text-3xl font-bold">{novel.title}</h1>
      <p className="mt-1 text-sm text-ink-600">{novel.genre}</p>
      <p className="mt-3 text-ink-700">{novel.blurb}</p>
      <ol className="mt-8 space-y-2">
        {novel.chapters.map((c) => (
          <li key={c.no}>
            <Link href={`/reading/${slug}/${c.no}`} className="flex items-center justify-between rounded-xl border border-ink-200 p-4 hover:border-ink-950">
              <span className="font-semibold">Chapter {c.no}: {c.title}</span>
              {mark?.chapter_no === c.no && <span className="text-xs font-bold text-brand-600">Your place</span>}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
