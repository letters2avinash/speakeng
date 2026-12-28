"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";

/** Saves where the learner stopped (the page mark): the distance the text has travelled, in pixels. */
export async function saveMarkAction(novelSlug: string, chapterNo: number, scrollPx: number) {
  const me = await getCurrentProfile();
  if (!me) return;
  const supabase = await createServerSupabase();
  await supabase.from("reading_progress").upsert({
    user_id: me.id,
    novel_slug: novelSlug,
    chapter_no: chapterNo,
    scroll_px: Math.max(0, Math.round(scrollPx)),
    updated_at: new Date().toISOString(),
  });
}

/** Records a finished chapter with its word count and reading speed. */
export async function completeChapterAction(novelSlug: string, chapterNo: number, words: number, wpm: number) {
  const me = await getCurrentProfile();
  if (!me) return;
  const supabase = await createServerSupabase();
  await supabase.from("reading_completions").upsert(
    { user_id: me.id, kind: "novel_chapter", item_key: `${novelSlug}:${chapterNo}`, words, wpm },
    { onConflict: "user_id,kind,item_key", ignoreDuplicates: true },
  );
  revalidatePath("/reading");
}

export type ReadingStats = {
  news: number;
  novels: number;
  chapters: number;
  words: number;
  avgWpm: number;
};

/** The learner's reading stats for the reading page. */
export async function readingStats(userId: string): Promise<ReadingStats> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("reading_completions").select("kind, item_key, words, wpm").eq("user_id", userId);
  const rows = data ?? [];
  const novelSlugs = new Set(rows.filter((r) => r.kind === "novel_chapter").map((r) => String(r.item_key).split(":")[0]));
  const chapters = rows.filter((r) => r.kind === "novel_chapter");
  const words = rows.reduce((sum, r) => sum + Number(r.words), 0);
  const avgWpm = chapters.length ? Math.round(chapters.reduce((s, r) => s + Number(r.wpm), 0) / chapters.length) : 0;
  return {
    news: rows.filter((r) => r.kind === "news").length,
    novels: novelSlugs.size,
    chapters: chapters.length,
    words,
    avgWpm,
  };
}

/** Records a finished news story or editorial for the stats. */
export async function completeNewsAction(itemId: string, words: number, wpm: number) {
  const me = await getCurrentProfile();
  if (!me) return;
  const supabase = await createServerSupabase();
  await supabase.from("reading_completions").upsert(
    { user_id: me.id, kind: "news", item_key: itemId, words, wpm },
    { onConflict: "user_id,kind,item_key", ignoreDuplicates: true },
  );
  revalidatePath("/reading");
}
