import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { AssistantChat } from "@/components/assistant-chat";

export const metadata = { title: "English helper" };

export default async function AssistantPage() {
  const me = await requireProfile("/assistant");
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("assistant_messages").select("role, content").eq("user_id", me.id).order("created_at", { ascending: false }).limit(30);
  const initial = [...(data ?? [])].reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content as string }));
  return (
    <section className="mx-auto flex max-w-2xl flex-col px-4 py-10">
      <h1 className="text-3xl font-bold">English helper</h1>
      <p className="mt-2 text-sm text-ink-700">Ask about grammar, words, pronunciation or how to answer a speaking task. Do not share personal details.</p>
      <AssistantChat initial={initial} />
    </section>
  );
}
