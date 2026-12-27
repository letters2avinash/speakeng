import "server-only";
import * as webpush from "web-push";
import { createServiceSupabase } from "@/lib/supabase/server";

export type NotificationKind = "friend_request" | "friend_accepted" | "new_message" | "post_reply" | "post_like" | "webinar_reminder" | "guarantee_decision";

const TITLES: Record<NotificationKind, string> = {
  friend_request: "New friend request",
  friend_accepted: "Friend request accepted",
  new_message: "New message",
  post_reply: "New reply on your post",
  post_like: "Someone liked your post",
  webinar_reminder: "Session starting soon",
  guarantee_decision: "Progress guarantee update",
};

export function pushConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}

/**
 * Writes an in-app notification and, when the learner has enabled reminders, sends Web Push.
 * Push is best effort: a failed push never blocks the action that caused it.
 */
export async function notify(userId: string, kind: NotificationKind, payload: Record<string, unknown> = {}, actorId: string | null = null) {
  const admin = createServiceSupabase();
  await admin.from("notifications").insert({ user_id: userId, kind, actor_id: actorId, payload });
  if (!pushConfigured()) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT!, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth_key").eq("user_id", userId);
  const body = JSON.stringify({ title: `SpeakEng: ${TITLES[kind]}`, body: String(payload.preview ?? ""), url: String(payload.url ?? "/") });
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, body, { TTL: 3600 });
      await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", s.id);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
}
