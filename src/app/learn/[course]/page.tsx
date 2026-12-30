import Link from "next/link";
import { notFound } from "next/navigation";
import { getCourseBySlug, courseView } from "@/lib/lms/queries";
import { CertificateButton } from "@/components/lms/certificate-button";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function CoursePage({ params }: { params: Promise<{ course: string }> }) {
  const { course: slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const { lessons, completed, unlocked, progress } = await courseView(course);
  const coursePath = `/learn/${course.slug}`;

  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const signedIn = !!auth.user;

  const byModule = new Map<string, { title: string; lessons: typeof lessons }>();
  for (const l of lessons) {
    const m = byModule.get(l.module_id) ?? { title: l.module_title, lessons: [] };
    m.lessons.push(l);
    byModule.set(l.module_id, m);
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm text-ink-500"><Link href="/learn" className="underline">Learn</Link> / {course.title}</p>
      <h1 className="mt-2 text-3xl font-bold">{course.title}</h1>
      <p className="mt-2 text-ink-700">{course.description}</p>

      <div className="mt-6" aria-label="Course progress">
        <div className="flex justify-between text-sm"><span>{progress.done} of {progress.total} lessons complete</span><span>{progress.pct}%</span></div>
        <div className="mt-2 h-2 rounded-full bg-ink-100"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${progress.pct}%` }} /></div>
      </div>

      {[...byModule.values()].map((m) => (
        <div key={m.title} className="mt-8">
          <h2 className="font-semibold">{m.title}</h2>
          <ol className="mt-3 space-y-2">
            {m.lessons.map((l, i) => {
              const isOpen = unlocked.has(l.id);
              const done = completed.has(l.id);
              const inner = (
                <>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-100 text-sm font-semibold">{done ? "✓" : isOpen ? i + 1 : "🔒"}</span>
                  <span className="flex-1">
                    <span className="block font-medium">{l.title}</span>
                    <span className="block text-xs text-ink-500">{isOpen ? (done ? "Completed" : `${Math.max(1, Math.round(l.duration_seconds / 60))} min`) : "Finish the previous lesson to unlock"}</span>
                  </span>
                </>
              );
              return (
                <li key={l.id}>
                  {isOpen ? (
                    <Link href={`${coursePath}/${l.slug}`} className="flex min-h-14 items-center gap-3 rounded-xl border border-ink-200 px-4 py-3 hover:border-brand-500">{inner}</Link>
                  ) : (
                    <div aria-disabled="true" className="flex min-h-14 items-center gap-3 rounded-xl border border-ink-100 bg-ink-50 px-4 py-3 text-ink-500">{inner}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}

      {progress.complete && signedIn && (
        <div className="mt-10 rounded-2xl bg-brand-50 p-5">
          <p className="font-semibold">Course complete</p>
          <div className="mt-3"><CertificateButton courseId={course.id} coursePath={coursePath} /></div>
        </div>
      )}
      {course.access_tier !== "free" && <p className="mt-6 rounded-lg bg-accent-100 p-3 text-sm">This course is part of SpeakEng Plus.<span data-web-only className="inline"> <a className="underline" href="/pricing">See plans</a>.</span></p>}
      {!signedIn && <p className="mt-8 text-sm text-ink-700"><Link href={`/auth/sign-in?next=${coursePath}`} className="underline">Sign in</Link> to track your progress.</p>}
    </section>
  );
}
