import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { FriendRequestRow, MarkRead } from "./notifications-client";
import { PushOptIn } from "@/components/push-opt-in";

export const metadata = { title: "Notifications" };

const LABEL: Record<string, string> = {
  friend_request: "sent you a friend request",
  connect_report: "sent you a connect report with their speaking scores",
  friend_accepted: "accepted your friend request",
  new_message: "sent you a message",
  post_reply: "replied to your post",
  post_like: "liked your post",
  webinar_reminder: "A session starts within the hour",
  guarantee_decision: "Your progress guarantee was updated",
};

export default async function NotificationsPage() {
  const me = await requireProfile("/notifications");
  const supabase = await createServerSupabase();
  const [{ data: notes }, { data: requests }] = await Promise.all([
    supabase.from("notifications").select("id, kind, payload, read_at, created_at, profiles!notifications_actor_id_fkey(display_name)").eq("user_id", me.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("friend_requests").select("id, requester_id, profiles!friend_requests_requester_id_fkey(display_name)").eq("addressee_id", me.id).eq("status", "pending"),
  ]);
  const unread = (notes ?? []).filter((n) => !n.read_at).map((n) => n.id);
  return (
    <section className="mx-auto grid max-w-3xl gap-8 px-4 py-10 md:grid-cols-[1fr_280px]">
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Notifications</h1>
          <MarkRead ids={unread} />
        </div>
        {(requests ?? []).length > 0 && (
          <div className="mt-6">
            <h2 className="font-semibold">Friend requests</h2>
            <ul className="mt-3 space-y-2">
              {(requests ?? []).map((r) => (
                <FriendRequestRow key={r.id} id={r.id} name={(r.profiles as unknown as { display_name: string } | null)?.display_name ?? "A learner"} />
              ))}
            </ul>
          </div>
        )}
        <ul className="mt-6 space-y-2">
          {(notes ?? []).map((n) => {
            const actor = (n.profiles as unknown as { display_name: string } | null)?.display_name;
            return (
              <li key={n.id} className={`rounded-xl border p-4 text-sm ${n.read_at ? "border-ink-200" : "border-brand-500 bg-brand-50"}`}>
                <span className="font-semibold">{actor ?? (n.payload as { title?: string })?.title ?? "SpeakEng"}</span>{" "}
                {LABEL[n.kind] ?? n.kind}
                <span className="mt-1 block text-xs text-ink-500">{new Date(n.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</span>
              </li>
            );
          })}
          {(notes ?? []).length === 0 && <li className="text-ink-700">You are all caught up.</li>}
        </ul>
      </div>
      <aside><PushOptIn /></aside>
    </section>
  );
}
