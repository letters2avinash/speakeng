"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile, requireProfile, requireRole } from "@/lib/auth/session";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { createMeeting, zoomConfigured } from "@/lib/live/zoom";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type ZoomResult = { ok: true; message?: string; joinUrl?: string } | { ok: false; message: string };

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "webinar";
}

/** Staff create a webinar with a Zoom meeting. Times are entered as India time (IST). */
export async function createWebinarAction(_prev: unknown, form: FormData): Promise<ZoomResult> {
  await requireRole(["admin", "team"], "/");
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in again." };
  const title = String(form.get("title") ?? "").trim();
  const skill = String(form.get("communication_skill") ?? "").trim();
  const when = String(form.get("starts_at") ?? "");
  const duration = Number(form.get("duration_minutes") ?? 60);
  const capacity = Math.min(100, Math.max(1, Number(form.get("capacity") ?? 100)));
  if (!title || !skill) return { ok: false, message: "Add a title and the communication skill." };
  const startsAt = new Date(`${when}:00+05:30`);
  if (!when || Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now()) return { ok: false, message: "Pick a date and time in the future." };
  if (!(duration >= 15 && duration <= 240)) return { ok: false, message: "Duration must be 15 to 240 minutes." };
  if (!zoomConfigured()) return { ok: false, message: "Zoom is not connected. Check the Zoom values in Vercel." };

  let meeting;
  try {
    meeting = await createMeeting({ title, startsAt, durationMin: duration });
  } catch (e) {
    return { ok: false, message: `Zoom did not create the meeting (${e instanceof Error ? e.message : "error"}).` };
  }
  const admin = createServiceSupabase();
  const slug = `${slugify(title)}-${Date.now().toString(36)}`;
  const { data, error } = await admin
    .from("webinars")
    .insert({ slug, title, communication_skill: skill, presenter_id: me.id, starts_at: startsAt.toISOString(), duration_minutes: duration, capacity, is_published: true, meet_url: null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: "Could not save the webinar." };
  // The join link is never written to webinars, which anyone can read. It lives only in webinar_zoom.
  await admin.from("webinar_zoom").insert({ webinar_id: data.id, meeting_id: meeting.meetingId, join_url: meeting.joinUrl, start_url: meeting.startUrl });
  revalidatePath("/live");
  revalidatePath("/live/admin");
  return { ok: true, message: "Webinar created with its Zoom meeting." };
}

/** Staff approve or decline a learner's registration. Approval is what lets the learner join. */
export async function setRegistrationAction(webinarId: string, userId: string, approved: boolean): Promise<ZoomResult> {
  await requireRole(["admin", "team"], "/");
  if (!UUID.test(webinarId) || !UUID.test(userId)) return { ok: false, message: "Bad request." };
  const admin = createServiceSupabase();
  if (approved) {
    const { data: w } = await admin.from("webinars").select("capacity").eq("id", webinarId).maybeSingle();
    const { count } = await admin.from("webinar_registrations").select("user_id", { count: "exact", head: true }).eq("webinar_id", webinarId).eq("approved", true);
    if (w && (count ?? 0) >= w.capacity) return { ok: false, message: `This webinar is full (${w.capacity} approved).` };
  }
  const { error } = await admin.from("webinar_registrations").update({ approved }).eq("webinar_id", webinarId).eq("user_id", userId);
  if (error) return { ok: false, message: "Could not update the registration." };
  revalidatePath("/live/admin");
  revalidatePath("/live");
  return { ok: true };
}

/** A learner who is approved gets the join link, from 15 minutes before the start until the end. */
export async function joinWebinarAction(webinarId: string): Promise<ZoomResult> {
  const me = await requireProfile("/live");
  if (!UUID.test(webinarId)) return { ok: false, message: "Not found." };
  const supabase = await createServerSupabase();
  const { data: reg } = await supabase.from("webinar_registrations").select("approved").eq("webinar_id", webinarId).eq("user_id", me.id).maybeSingle();
  if (!reg) return { ok: false, message: "Register for this webinar first." };
  if (!reg.approved) return { ok: false, message: "Your place is waiting for approval." };
  const admin = createServiceSupabase();
  const { data: w } = await admin.from("webinars").select("starts_at, duration_minutes, is_published").eq("id", webinarId).maybeSingle();
  if (!w || !w.is_published) return { ok: false, message: "Not found." };
  const start = new Date(w.starts_at).getTime();
  const now = Date.now();
  if (now < start - 15 * 60_000) return { ok: false, message: "The join button opens 15 minutes before the start." };
  if (now > start + w.duration_minutes * 60_000) return { ok: false, message: "This webinar has ended." };
  const { data: z } = await admin.from("webinar_zoom").select("join_url").eq("webinar_id", webinarId).maybeSingle();
  if (!z) return { ok: false, message: "The meeting link is not ready yet." };
  return { ok: true, joinUrl: z.join_url };
}
