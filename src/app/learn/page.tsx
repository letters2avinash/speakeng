import Link from "next/link";
import { listCourses } from "@/lib/lms/queries";

export const metadata = { title: "Learn", description: "Grammar, vocabulary and sentence-structure courses with lessons, quizzes and certificates." };

const TIER_LABEL: Record<string, string> = { free: "Free", plus: "SpeakEng Plus", programme: "12-week programme" };
const CATEGORY_LABEL: Record<string, string> = { grammar: "Grammar", vocabulary: "Vocabulary", sentence_structure: "Sentence structures" };

export default async function LearnPage() {
  const courses = await listCourses();
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Learn</h1>
      <p className="mt-2 max-w-2xl text-ink-700">Courses in grammar, vocabulary and sentence structure. Lessons open one after another. Finish each lesson to unlock the next.</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => (
          <li key={c.id}>
            <Link href={`/learn/${c.slug}`} className="block h-full rounded-2xl border border-ink-200 p-5 hover:border-brand-500">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-600">
                <span>{CATEGORY_LABEL[c.category] ?? c.category}</span>
                <span className="text-ink-500">· {c.level}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold">{c.title}</h2>
              <p className="mt-2 text-sm text-ink-700">{c.description}</p>
              <p className="mt-4 inline-block rounded-full bg-ink-100 px-3 py-1 text-xs font-medium">{TIER_LABEL[c.access_tier] ?? c.access_tier}</p>
            </Link>
          </li>
        ))}
      </ul>
      {courses.length === 0 && <p className="mt-8 text-ink-700">No courses are published yet.</p>}
    </section>
  );
}
