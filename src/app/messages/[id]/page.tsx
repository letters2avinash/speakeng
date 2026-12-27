import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { Thread } from "@/components/messages/thread";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireProfile(`/messages/${id}`);
  const supabase = await createServerSupabase();
  const { data: conv } = await supabase.from("conversations").select("id, kind, title").eq("id", id).maybeSingle();
  if (!conv) notFound();
  const { data: msgs } = await supabase
    .from("messages")
    .select("id, body, sender_id, created_at, hidden")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true })
    .limit(200);
  return (
    <section className="mx-auto flex max-w-2xl flex-col px-4 py-6">
      <h1 className="text-xl font-semibold">{conv.kind === "group" ? conv.title ?? "Group chat" : "Direct message"}</h1>
      <Thread conversationId={id} meId={me.id} initial={(msgs ?? []).map((m) => ({ id: m.id, body: m.body, senderId: m.sender_id, createdAt: m.created_at }))} />
    </section>
  );
}
