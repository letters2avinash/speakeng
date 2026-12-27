import { notFound, redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { flag } from "@/lib/env";
import { providerChoice } from "@/lib/speech/pipeline";
import { Recorder } from "@/components/speak/recorder";

export default async function SpeakTaskPage({ params }: { params: Promise<{ task: string }> }) {
  const { task: slug } = await params;
  const me = await getCurrentProfile();
  if (!me) redirect(`/auth/sign-in?next=/speak/${slug}`);

  const supabase = await createServerSupabase();
  const { data: task } = await supabase
    .from("speaking_task_types")
    .select("id, slug, name, instructions, prep_seconds, max_seconds")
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

  const choice = providerChoice();
  const demo = choice.pronunciation === "mock" || choice.judge === "mock";
  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm text-ink-500">Speaking lab / {task.name}</p>
      <h1 className="mt-2 text-3xl font-bold">{task.name}</h1>
      <div className="mt-8">
        <Recorder
          task={{
            slug: task.slug,
            name: task.name,
            instructions: task.instructions,
            prepSeconds: task.prep_seconds,
            maxSeconds: task.max_seconds,
            isListening: task.slug === "echo-chamber",
          }}
          questions={(questions ?? []).map((q) => ({ id: q.id, prompt: q.prompt_text.replace(/^Repeat:\s*/, ""), context: q.context_text ?? "" }))}
          strictEnabled={flag("SPEECH_STRICT_MODE_ENABLED", true)}
          userId={me.id}
          previewMock={demo}
        />
      </div>
    </section>
  );
}
