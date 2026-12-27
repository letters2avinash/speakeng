import { requireArea } from "@/lib/admin/guard";
import { createServiceSupabase } from "@/lib/supabase/server";
import { CourseForm, LessonForm, QuestionForm } from "./forms";

export const metadata = { title: "Content" };

export default async function ContentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireArea("content");
  const sp = await searchParams;
  const admin = createServiceSupabase();
  const [{ data: courses }, { data: modules }, { data: lessons }, { data: tasks }, { data: questions }] = await Promise.all([
    admin.from("courses").select("id, slug, title, description, category, level, access_tier, is_published").order("sort_order"),
    admin.from("modules").select("id, course_id, title").order("sort_order"),
    admin.from("lessons").select("id, module_id, slug, title, youtube_video_id, body_md, duration_seconds, notes_path, is_published").order("sort_order"),
    admin.from("speaking_task_types").select("id, slug, name").order("sort_order"),
    admin.from("speaking_questions").select("id, task_type_id, prompt_text, context_text, target_keywords, is_active").order("created_at", { ascending: false }).limit(60),
  ]);
  const editing = sp.lesson ? (lessons ?? []).find((l) => l.id === sp.lesson) : undefined;
  const moduleOptions = (modules ?? []).map((m) => ({ id: m.id, label: `${(courses ?? []).find((c) => c.id === m.course_id)?.title ?? "Course"} · ${m.title}` }));

  return (
    <section className="space-y-12">
      <div>
        <h1 className="text-2xl font-bold">Content</h1>
        <p className="mt-1 text-sm text-ink-700">Courses, lessons and speaking questions. Changes go live at once when published.</p>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Courses</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(courses ?? []).map((c) => <li key={c.id} className="rounded-lg bg-ink-50 px-3 py-2">{c.title} · {c.slug} · {c.access_tier} · {c.is_published ? "published" : "draft"}</li>)}
        </ul>
        <div className="mt-4"><CourseForm /></div>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Lessons</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(lessons ?? []).map((l) => (
            <li key={l.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-ink-50 px-3 py-2">
              <span>{l.title} · {l.slug} · {l.is_published ? "published" : "draft"} · {l.youtube_video_id ? "video" : "text only"}{l.notes_path ? " · notes" : ""}</span>
              <a className="underline" href={`/admin/content?lesson=${l.id}`}>Edit</a>
            </li>
          ))}
        </ul>
        <div className="mt-4"><LessonForm moduleOptions={moduleOptions} existing={editing ? { ...editing, module_id: editing.module_id } : null} /></div>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Speaking questions</h2>
        <p className="mt-1 text-sm text-ink-700">Write original prompts set in Indian student and worker life. Do not use any third-party test&apos;s questions.</p>
        <ul className="mt-3 space-y-2 text-sm">
          {(questions ?? []).slice(0, 25).map((q) => (
            <li key={q.id} className="rounded-lg bg-ink-50 px-3 py-2">{q.prompt_text.slice(0, 140)} · {q.is_active ? "active" : "off"}</li>
          ))}
        </ul>
        <div className="mt-4"><QuestionForm tasks={(tasks ?? []).map((t) => ({ id: t.id, name: t.name }))} /></div>
      </div>
    </section>
  );
}
