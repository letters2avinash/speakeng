import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/server";

/**
 * Sends reminders for webinars starting within the next hour. Called by Vercel Cron with CRON_SECRET.
 * Writes an in-app notification for each registrant once (reminder_sent_at guards repeats).
 * Web Push delivery is added with notifications in Phase 7.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const admin = createServiceSupabase();
  const now = new Date();
  const soon = new Date(now.getTime() + 60 * 60 * 1000);
  const { data: webinars } = await admin
    .from("webinars")
    .select("id, title, starts_at")
    .eq("is_published", true)
    .gte("starts_at", now.toISOString())
    .lte("starts_at", soon.toISOString());

  let sent = 0;
  for (const w of webinars ?? []) {
    const { data: regs } = await admin
      .from("webinar_registrations")
      .select("user_id")
      .eq("webinar_id", w.id)
      .is("reminder_sent_at", null);
    const rows = (regs ?? []).map((r) => ({
      user_id: r.user_id,
      kind: "webinar_reminder",
      payload: { webinar_id: w.id, title: w.title, starts_at: w.starts_at, url: "/live" },
    }));
    if (rows.length) {
      await admin.from("notifications").insert(rows);
      await admin.from("webinar_registrations").update({ reminder_sent_at: now.toISOString() }).eq("webinar_id", w.id).is("reminder_sent_at", null);
      sent += rows.length;
    }
  }
  return NextResponse.json({ ok: true, reminders: sent });
}
