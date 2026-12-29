import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth/session";
import { flag } from "@/lib/env";
import { providerChoice } from "@/lib/speech/pipeline";
import { Recorder } from "@/components/speak/recorder";
import { SharedAnswers } from "@/components/speak/shared-answers";
import { MyAttempts } from "@/components/speak/my-attempts";

const BTN = "flex h-11 items-center justify-center rounded-xl border-2 px-4 text-sm font-semibold";

export default async function SpeakTaskPage({ params, searchParams }: { params: Promise<{ task: string }>; searchParams: Promise<{ n?: string }> }) {
  const { task: slug } = await params;
  const { n } = await searchParams;
  // Guests go to sign-in; signed-in users without a profile finish onboarding first.
  const me = await requireProfile(`/speak/${slug}`);

  const supabase = await createServerSupabase();
  const { data: task } = await supabase
    .from("speaking_task_types")
    .select("id, slug, name, description, instructions, prep_seconds, max_seconds")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (!task) notFound();

  // Count and the requested question are fetched together, so the page waits for one round trip.
  const requested = Number.parseInt(n ?? "", 10);
  const rowAt = (i: number) =>
    supabase
      .from("speaking_questions")
      .select("id, prompt_text, context_text")
      .eq("task_type_id", task.id)
      .eq("is_active", true)
      .order("sort_order")
      .range(i - 1, i - 1);
  const [{ count }, first] = await Promise.all([
    supabase.from("speaking_questions").select("id", { count: "exact", head: true }).eq("task_type_id", task.id).eq("is_active", true),
    rowAt(Number.isFinite(requested) && requested >= 1 ? requested : 1),
  ]);
  const total = count ?? 0;
  if (total === 0) notFound();

  // Question number from the link (1-based). With no valid number, start at a random question.
  const valid = Number.isFinite(requested) && requested >= 1 && requested <= total;
  const number = valid ? requested : Math.floor(Math.random() * total) + 1;
  const row = valid ? first.data?.[0] : (await rowAt(number)).data?.[0];
  if (!row) notFound();
  // Listening tasks never send the sentence to the browser: it is played from the server by id.
  const listening = task.slug === "echo-chamber";
  const question = {
    id: row.id,
    prompt: listening ? "" : row.prompt_text.replace(/^Repeat:\s*/, ""),
    context: listening ? "" : row.context_text ?? "",
  };

  const prevNo = number === 1 ? total : number - 1;
  const nextNo = number === total ? 1 : number + 1;
  const randomNo = Math.floor(Math.random() * total) + 1;
  const base = `/speak/${task.slug}`;

  const choice = providerChoice();
  const demo = choice.pronunciation === "mock" || choice.judge === "mock";
  return (
    <section className="mx-auto min-w-0 max-w-3xl px-3 py-4 sm:px-4 sm:py-8">
      <header className="hidden rounded-2xl bg-ink-50 p-5 sm:block">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Speaking lab</p>
        <h1 className="mt-1 text-2xl font-bold">{task.name}</h1>
        <p className="mt-2 text-sm text-ink-700">{task.description}</p>
        <p className="mt-2 text-xs text-ink-500">{task.prep_seconds > 0 ? `${task.prep_seconds}s prep · ` : ""}up to {task.max_seconds}s per answer</p>
      </header>

      {/* Question number, a jump box and Random. No list, so no question text is shown here. */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-semibold tabular-nums">Question {number} of {total}</p>
        <form action={base} method="get" className="flex items-center gap-2">
          <input
            type="number"
            name="n"
            min={1}
            max={total}
            placeholder="Go to #"
            aria-label="Go to question number"
            className="h-11 w-28 rounded-xl border-2 border-ink-300 px-3 text-sm"
          />
          <button type="submit" className={`${BTN} border-ink-950 bg-ink-950 text-white`}>Go</button>
        </form>
        <Link href={`${base}?n=${randomNo}`} className={`${BTN} border-ink-300 bg-white text-ink-900 hover:border-ink-950`}>Random</Link>
      </div>

      <div className="mt-4">
        <Recorder
          key={question.id}
          task={{
            slug: task.slug,
            name: task.name,
            instructions: task.instructions,
            prepSeconds: task.prep_seconds,
            maxSeconds: task.max_seconds,
            isListening: task.slug === "echo-chamber",
          }}
          question={question}
          prevHref={`${base}?n=${prevNo}`}
          nextHref={`${base}?n=${nextNo}`}
          strictEnabled={flag("SPEECH_STRICT_MODE_ENABLED", true)}
          userId={me.id}
          previewMock={demo}
        />
      </div>
      <Suspense fallback={null}>
        <MyAttempts questionId={question.id} />
      </Suspense>
      <Suspense fallback={null}>
        <SharedAnswers questionId={question.id} meId={me.id} meIsPublic={me.speaking_public} />
      </Suspense>
    </section>
  );
}
