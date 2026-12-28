import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth/session";
import { flag } from "@/lib/env";
import { providerChoice } from "@/lib/speech/pipeline";
import { Recorder } from "@/components/speak/recorder";
import { SharedAnswers } from "@/components/speak/shared-answers";

export default async function SpeakTaskPage({ params, searchParams }: { params: Promise<{ task: string }>; searchParams: Promise<{ q?: string }> }) {
  const { task: slug } = await params;
  const { q } = await searchParams;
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

  const { data: questions } = await supabase
    .from("speaking_questions")
    .select("id, prompt_text, context_text")
    .eq("task_type_id", task.id)
    .eq("is_active", true)
    .order("sort_order");
  const list = (questions ?? []).map((x) => ({ id: x.id, prompt: x.prompt_text.replace(/^Repeat:\s*/, ""), context: x.context_text ?? "" }));
  const activeId = list.find((x) => x.id === q)?.id ?? list[0]?.id;

  const choice = providerChoice();
  const demo = choice.pronunciation === "mock" || choice.judge === "mock";
  return (
    <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside aria-label="Questions" className="rounded-2xl border border-ink-200 p-3 lg:max-h-[80vh] lg:overflow-y-auto">
        <p className="mb-1 px-1 text-xs text-ink-500">Speaking lab · {task.name}</p>
        <p className="mb-2 px-1 text-xs text-ink-500">{list.length} questions</p>
        <ol className="space-y-1">
          {list.map((item, i) => (
            <li key={item.id}>
              <Link
                href={`/speak/${task.slug}?q=${item.id}`}
                aria-current={item.id === activeId ? "true" : undefined}
                className={`block rounded-lg px-3 py-2 text-sm ${item.id === activeId ? "bg-brand-50 font-semibold text-brand-600" : "hover:bg-ink-50"}`}
              >
                <span className="text-ink-500">{i + 1}.</span> {item.prompt.slice(0, 60)}{item.prompt.length > 60 ? "…" : ""}
              </Link>
            </li>
          ))}
        </ol>
      </aside>

      <div className="min-w-0">
        <header className="rounded-2xl bg-ink-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Speaking lab</p>
          <h1 className="mt-1 text-2xl font-bold">{task.name}</h1>
          <p className="mt-2 text-sm text-ink-700">{task.description}</p>
          <p className="mt-2 text-xs text-ink-500">{task.prep_seconds > 0 ? `${task.prep_seconds}s prep · ` : ""}up to {task.max_seconds}s per answer</p>
        </header>
        <div className="mt-6">
          <Recorder
            key={activeId}
            initialQuestionId={activeId}
            task={{
              slug: task.slug,
              name: task.name,
              instructions: task.instructions,
              prepSeconds: task.prep_seconds,
              maxSeconds: task.max_seconds,
              isListening: task.slug === "echo-chamber",
            }}
            questions={list.map((x) => ({ id: x.id, prompt: x.prompt, context: x.context }))}
            strictEnabled={flag("SPEECH_STRICT_MODE_ENABLED", true)}
            userId={me.id}
            previewMock={demo}
          />
        </div>
        {activeId && <SharedAnswers questionId={activeId} meId={me.id} meIsPublic={me.speaking_public} />}
      </div>
    </section>
  );
}
