import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { NOVELS } from "@/content/reading/novels";
import { createServerSupabase } from "@/lib/supabase/server";
import { Reader } from "@/components/reading/reader";
import { countWords } from "@/lib/reading/scroll";

export default async function ChapterPage({ params }: { params: Promise<{ novel: string; chapter: string }> }) {
  const { novel: slug, chapter } = await params;
  const novel = NOVELS.find((n) => n.slug === slug);
  const no = Number(chapter);
  const ch = novel?.chapters.find((c) => c.no === no);
  if (!novel || !ch) notFound();
  const me = await requireProfile(`/reading/${slug}/${no}`);
  const supabase = await createServerSupabase();
  const { data: mark } = await supabase.from("reading_progress").select("chapter_no, scroll_px").eq("user_id", me.id).eq("novel_slug", slug).maybeSingle();
  const startPx = mark?.chapter_no === no ? mark.scroll_px : 0;
  const next = novel.chapters.find((c) => c.no === no + 1);
  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <Link href={`/reading/${slug}`} className="text-sm underline">{novel.title}</Link>
      <h1 className="mt-3 text-2xl font-bold">Chapter {ch.no}: {ch.title}</h1>
      <p className="mb-6 mt-1 text-sm text-ink-600">{countWords(ch.paragraphs)} words</p>
      <Reader
        novelSlug={slug}
        chapterNo={no}
        paragraphs={ch.paragraphs}
        words={countWords(ch.paragraphs)}
        startPx={startPx}
        nextHref={next ? `/reading/${slug}/${next.no}` : null}
      />
    </section>
  );
}
