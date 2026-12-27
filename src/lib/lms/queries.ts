import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import { unlockedLessonIds, courseProgress } from "./progress";

export type LessonRow = {
  id: string;
  slug: string;
  title: string;
  youtube_video_id: string | null;
  body_md: string;
  notes_path: string | null;
  duration_seconds: number;
  sort_order: number;
  module_id: string;
  module_title: string;
  module_sort: number;
};

export type CourseRow = { id: string; slug: string; title: string; description: string; category: string; level: string; access_tier: string };

export async function listCourses() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("courses").select("id, slug, title, description, category, level, access_tier").eq("is_published", true).order("sort_order").order("title");
  return (data ?? []) as CourseRow[];
}

export async function getCourseBySlug(slug: string) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("courses").select("id, slug, title, description, category, level, access_tier").eq("slug", slug).eq("is_published", true).maybeSingle();
  return (data ?? null) as CourseRow | null;
}

/** All published lessons for a course in learning order, with module titles. */
export async function getCourseLessons(courseId: string): Promise<LessonRow[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("modules")
    .select("id, title, sort_order, lessons(id, slug, title, youtube_video_id, body_md, notes_path, duration_seconds, sort_order, is_published)")
    .eq("course_id", courseId)
    .eq("is_published", true)
    .order("sort_order");
  const out: LessonRow[] = [];
  for (const m of (data ?? []) as Array<{ id: string; title: string; sort_order: number; lessons: Array<Record<string, unknown>> }>) {
    for (const l of m.lessons.filter((x) => x.is_published).sort((a, b) => Number(a.sort_order) - Number(b.sort_order))) {
      out.push({
        id: String(l.id),
        slug: String(l.slug),
        title: String(l.title),
        youtube_video_id: (l.youtube_video_id as string | null) ?? null,
        body_md: String(l.body_md ?? ""),
        notes_path: (l.notes_path as string | null) ?? null,
        duration_seconds: Number(l.duration_seconds ?? 0),
        sort_order: Number(l.sort_order),
        module_id: m.id,
        module_title: m.title,
        module_sort: m.sort_order,
      });
    }
  }
  return out;
}

/** Completed lesson ids for the signed-in learner within one course. */
export async function completedLessonIds(courseLessonIds: string[]): Promise<Set<string>> {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user || courseLessonIds.length === 0) return new Set();
  const { data } = await supabase.from("lesson_progress").select("lesson_id").eq("user_id", auth.user.id).in("lesson_id", courseLessonIds);
  return new Set((data ?? []).map((r) => String(r.lesson_id)));
}

export async function courseView(course: CourseRow) {
  const lessons = await getCourseLessons(course.id);
  const ids = lessons.map((l) => l.id);
  const completed = await completedLessonIds(ids);
  const unlocked = unlockedLessonIds(ids, completed);
  return { lessons, completed, unlocked, progress: courseProgress(ids, completed) };
}
