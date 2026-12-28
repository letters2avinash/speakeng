import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { Reader } from "@/components/reading/reader";
import { countWords } from "@/lib/reading/scroll";

export default async function NewsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireProfile(`/reading/news/${id}`);
  const supabase = await createServerSupabase();
  const { data: item } = await supabase.from("news_items").select("id, kind, title, body, source_name, source_url, words").eq("id", id).maybeSingle();
  if (!item) notFound();
  const paragraphs = String(item.body).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const label = item.kind === "editorial" ? "Editorial" : item.kind === "national" ? "National news" : "International news";
  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/reading" className="inline-flex h-9 items-center rounded-lg border border-ink-300 px-3 text-sm font-semibold hover:border-ink-950">All reading</Link>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-brand-600">{label}</p>
      <h1 className="mt-1 text-2xl font-bold">{item.title}</h1>
      <p className="mb-6 mt-1 text-sm text-ink-600">
        {countWords(paragraphs)} words ·{" "}
        {item.source_url ? (
          <a href={String(item.source_url)} target="_blank" rel="noopener noreferrer" className="underline">Original: {item.source_name}</a>
        ) : (
          <span>{item.source_name}</span>
        )}
      </p>
      <Reader
        novelSlug="news"
        chapterNo={1}
        paragraphs={paragraphs}
        words={countWords(paragraphs)}
        startTravel={0}
        prev={null}
        next={null}
        novelHref="/reading"
        newsId={String(item.id)}
      />
    </section>
  );
}
