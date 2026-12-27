import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCourseBySlug, courseView } from "@/lib/lms/queries";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { entitlementFrom, courseOpen } from "@/lib/billing/entitlements";
import { ExerciseCard } from "@/components/lms/exercise-card";
import { QuizPlayer } from "@/components/lms/quiz-player";
import { CompleteButton } from "@/components/lms/complete-button";

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const course = await getCourseBySlug(courseSlug);
  if (!course) notFound();
  const { lessons, completed, unlocked } = await courseView(course);
  const idx = lessons.findIndex((l) => l.slug === lessonSlug);
  if (idx < 0) notFound();
  const lesson = lessons[idx]!;
  const coursePath = `/learn/${course.slug}`;

  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/auth/sign-in?next=${coursePath}/${lessonSlug}`);
  if (!unlocked.has(lesson.id)) redirect(coursePath);
  const { data: subs } = await supabase.from("subscriptions").select("plan_id, status, current_period_end, plans(access_tier)").eq("user_id", auth.user.id);
  const tier = entitlementFrom(
    (subs ?? []).map((x) => ({ plan_id: x.plan_id as string, status: x.status as string, current_period_end: x.current_period_end as string, access_tier: ((x.plans as unknown as { access_tier: "plus" | "programme" } | null)?.access_tier ?? "plus") })),
  ).tier;
  if (!courseOpen(course.access_tier as "free" | "plus" | "programme", tier)) redirect(`/pricing?course=${course.slug}`);

  const { data: exercises } = await supabase.from("exercises").select("id, kind, prompt, options, explanation, sort_order").eq("lesson_id", lesson.id).order("sort_order");
  const { data: quiz } = await supabase.from("quizzes").select("id, pass_mark_pct").eq("lesson_id", lesson.id).maybeSingle();
  const { data: questions } = quiz
    ? await supabase.from("quiz_questions").select("id, prompt, options, sort_order").eq("quiz_id", quiz.id).order("sort_order")
    : { data: [] as never[] };

  let notesUrl: string | null = null;
  if (lesson.notes_path) {
    const admin = createServiceSupabase();
    const { data } = await admin.storage.from("lesson-notes").createSignedUrl(lesson.notes_path, 600);
    notesUrl = data?.signedUrl ?? null;
  }

  const next = lessons[idx + 1];

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm text-ink-500"><Link href={coursePath} className="underline">{course.title}</Link> / {lesson.module_title}</p>
      <h1 className="mt-2 text-3xl font-bold">{lesson.title}</h1>

      {lesson.youtube_video_id && (
        <div className="mt-6 aspect-video overflow-hidden rounded-2xl bg-ink-950">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${lesson.youtube_video_id}`}
            title={lesson.title}
            className="h-full w-full"
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      <div className="prose-speakeng mt-6 whitespace-pre-line text-lg leading-relaxed text-ink-800">{lesson.body_md}</div>

      {notesUrl && (
        <p className="mt-6">
          <a href={notesUrl} className="inline-flex min-h-11 items-center rounded-lg border border-ink-950 px-4 font-semibold" download>
            Download notes (PDF)
          </a>
        </p>
      )}

      {exercises && exercises.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Practice</h2>
          <div className="mt-4 space-y-4">
            {exercises.map((e, i) => (
              <ExerciseCard key={e.id} index={i} exercise={{ id: e.id, kind: e.kind, prompt: e.prompt, options: (e.options as string[]) ?? [], explanation: e.explanation }} />
            ))}
          </div>
        </section>
      )}

      {quiz && questions && questions.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Quiz</h2>
          <div className="mt-4">
            <QuizPlayer
              quizId={quiz.id}
              passMarkPct={quiz.pass_mark_pct}
              lessonPath={`${coursePath}/${lessonSlug}`}
              questions={questions.map((q) => ({ id: q.id, prompt: q.prompt, options: (q.options as string[]) ?? [] }))}
            />
          </div>
        </section>
      )}

      <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-ink-200 pt-6">
        <CompleteButton lessonId={lesson.id} coursePath={coursePath} completed={completed.has(lesson.id)} />
        {next && completed.has(lesson.id) && (
          <Link href={`${coursePath}/${next.slug}`} className="font-semibold underline">Next lesson →</Link>
        )}
      </div>
    </article>
  );
}
