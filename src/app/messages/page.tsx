import Link from "next/link";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { GroupForm } from "@/components/messages/group-form";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const me = await requireProfile("/messages");
  const supabase = await createServerSupabase();
  const { data: memberships } = await supabase.from("conversation_members").select("conversation_id, conversations(id, kind, title, last_message_at)").eq("user_id", me.id);
  const convs = (memberships ?? []).map((m) => m.conversations as unknown as { id: string; kind: string; title: string | null; last_message_at: string | null }).filter(Boolean);
  convs.sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? ""));
  const canGroup = me.is_minor ? me.consent_status === "verified" : true;
  return (
    <section className="mx-auto grid max-w-4xl gap-8 px-4 py-10 md:grid-cols-[1fr_320px]">
      <div>
        <h1 className="text-3xl font-bold">Messages</h1>
        <p className="mt-2 text-sm text-ink-700">You can message friends and learners who follow the community rules. Learners under 18 message friends only.</p>
        <ul className="mt-6 space-y-2">
          {convs.map((c) => (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className="block rounded-xl border border-ink-200 p-4 hover:border-brand-500">
                <span className="font-semibold">{c.kind === "group" ? c.title ?? "Group chat" : "Direct message"}</span>
                <span className="mt-1 block text-xs text-ink-500">{c.last_message_at ? new Date(c.last_message_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "No messages yet"}</span>
              </Link>
            </li>
          ))}
          {convs.length === 0 && <li className="text-ink-700">No conversations yet. Open a learner&apos;s profile and choose &ldquo;Message&rdquo;.</li>}
        </ul>
      </div>
      {canGroup && <GroupForm />}
    </section>
  );
}
