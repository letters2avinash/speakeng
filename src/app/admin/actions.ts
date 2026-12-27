"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServiceSupabase } from "@/lib/supabase/server";
import { audit, requireArea } from "@/lib/admin/guard";

export type AdminResult = { ok: true; message?: string } | { ok: false; message: string };

const fail = (message: string): AdminResult => ({ ok: false, message });

/* ---------- users ---------- */
export async function setRoleAction(userId: string, role: "learner" | "team" | "moderator" | "admin"): Promise<AdminResult> {
  const me = await requireArea("users");
  if (userId === me.id && role !== "admin") return fail("You cannot remove your own admin role.");
  const admin = createServiceSupabase();
  const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
  if (error) return fail("Could not change the role.");
  if (role === "team") {
    await admin.from("team_members").upsert({ profile_id: userId, title: "Speaking coach", skills: [] }, { onConflict: "profile_id" });
  }
  await audit(me.id, "user.role_changed", "profiles", userId, { role });
  revalidatePath("/admin/users");
  return { ok: true, message: "Role updated." };
}

/* ---------- content: courses, lessons, speaking questions ---------- */
const courseSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(400),
  category: z.enum(["grammar", "vocabulary", "sentence_structure"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  accessTier: z.enum(["free", "plus", "programme"]),
  isPublished: z.coerce.boolean().optional(),
});

export async function saveCourseAction(input: unknown): Promise<AdminResult> {
  const me = await requireArea("content");
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the course details.");
  const v = parsed.data;
  const admin = createServiceSupabase();
  const { error } = await admin.from("courses").upsert({
    slug: v.slug, title: v.title, description: v.description, category: v.category, level: v.level,
    access_tier: v.accessTier, is_published: !!v.isPublished, updated_at: new Date().toISOString(),
  }, { onConflict: "slug" });
  if (error) return fail("Could not save the course.");
  await audit(me.id, "course.saved", "courses", v.slug, { published: !!v.isPublished });
  revalidatePath("/learn");
  revalidatePath("/admin/content");
  return { ok: true, message: "Course saved." };
}

const lessonSchema = z.object({
  lessonId: z.string().uuid().optional(),
  moduleId: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  title: z.string().trim().min(3).max(140),
  youtubeVideoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional().or(z.literal("")),
  bodyMd: z.string().max(20000),
  durationSeconds: z.coerce.number().int().min(0).max(7200),
  notesPath: z.string().max(300).optional().or(z.literal("")),
  isPublished: z.coerce.boolean().optional(),
});

export async function saveLessonAction(input: unknown): Promise<AdminResult> {
  const me = await requireArea("content");
  const parsed = lessonSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the lesson details.");
  const v = parsed.data;
  const admin = createServiceSupabase();
  const row = {
    module_id: v.moduleId, slug: v.slug, title: v.title, youtube_video_id: v.youtubeVideoId || null, body_md: v.bodyMd,
    duration_seconds: v.durationSeconds, notes_path: v.notesPath || null, is_published: !!v.isPublished,
  };
  const { error } = v.lessonId
    ? await admin.from("lessons").update(row).eq("id", v.lessonId)
    : await admin.from("lessons").insert(row);
  if (error) return fail("Could not save the lesson. Check the slug is unique in its module.");
  await audit(me.id, "lesson.saved", "lessons", v.lessonId ?? v.slug, { published: !!v.isPublished });
  revalidatePath("/learn");
  return { ok: true, message: "Lesson saved." };
}

const questionSchema = z.object({
  questionId: z.string().uuid().optional(),
  taskTypeId: z.string().uuid(),
  prompt: z.string().trim().min(5).max(600),
  context: z.string().trim().max(800).optional(),
  keywords: z.string().max(300).optional(),
  isActive: z.coerce.boolean().optional(),
});

export async function saveQuestionAction(input: unknown): Promise<AdminResult> {
  const me = await requireArea("content");
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the question.");
  const v = parsed.data;
  const admin = createServiceSupabase();
  const row = {
    task_type_id: v.taskTypeId,
    prompt_text: v.prompt,
    context_text: v.context ?? "",
    target_keywords: (v.keywords ?? "").split(",").map((k) => k.trim()).filter(Boolean).slice(0, 12),
    is_active: !!v.isActive,
  };
  const { error } = v.questionId
    ? await admin.from("speaking_questions").update(row).eq("id", v.questionId)
    : await admin.from("speaking_questions").insert(row);
  if (error) return fail("Could not save the question.");
  await audit(me.id, "speaking_question.saved", "speaking_questions", v.questionId ?? "new", {});
  revalidatePath("/speak");
  return { ok: true, message: "Question saved." };
}

/* ---------- scoring review ---------- */
export async function reviewScoreAction(attemptId: string, status: "none" | "flagged" | "reviewed", note: string): Promise<AdminResult> {
  const me = await requireArea("scoring");
  const admin = createServiceSupabase();
  const { error } = await admin.from("speaking_scores").update({
    review_status: status,
    reviewed_by: me.id,
    reviewed_at: new Date().toISOString(),
    review_note: note.slice(0, 500),
  }).eq("attempt_id", attemptId);
  if (error) return fail("Could not record the review.");
  await audit(me.id, "score.reviewed", "speaking_scores", attemptId, { status });
  revalidatePath("/admin/scoring");
  return { ok: true };
}

/* ---------- live and team ---------- */
const webinarSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  title: z.string().trim().min(3).max(140),
  skill: z.string().trim().min(2).max(80),
  presenterHandle: z.string().trim().toLowerCase().min(3).max(24),
  startsAt: z.string().min(1),
  durationMinutes: z.coerce.number().int().min(15).max(240),
  meetUrl: z.string().url().optional().or(z.literal("")),
  isPublished: z.coerce.boolean().optional(),
});

export async function saveWebinarAction(input: unknown): Promise<AdminResult> {
  const me = await requireArea("live");
  const parsed = webinarSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the webinar details.");
  const v = parsed.data;
  const admin = createServiceSupabase();
  const { data: presenter } = await admin.from("profiles").select("id").eq("handle", v.presenterHandle).maybeSingle();
  if (!presenter) return fail("No learner has that handle.");
  const { data: tm } = await admin.from("team_members").select("profile_id").eq("profile_id", presenter.id).maybeSingle();
  if (!tm) return fail("That person is not in the team yet. Add them under Live and team first.");
  const startsAt = new Date(`${v.startsAt}:00+05:30`);
  if (Number.isNaN(startsAt.getTime())) return fail("Pick a valid start time.");
  const { error } = await admin.from("webinars").upsert({
    slug: v.slug, title: v.title, communication_skill: v.skill, presenter_id: presenter.id,
    starts_at: startsAt.toISOString(), duration_minutes: v.durationMinutes, meet_url: v.meetUrl || null, is_published: !!v.isPublished,
  }, { onConflict: "slug" });
  if (error) return fail("Could not save the webinar.");
  await audit(me.id, "webinar.saved", "webinars", v.slug, {});
  revalidatePath("/live");
  return { ok: true, message: "Webinar saved." };
}

export async function saveTeamMemberAction(handle: string, title: string, skills: string, active: boolean): Promise<AdminResult> {
  const me = await requireArea("live");
  const admin = createServiceSupabase();
  const { data: p } = await admin.from("profiles").select("id").eq("handle", handle.trim().toLowerCase()).maybeSingle();
  if (!p) return fail("No learner has that handle.");
  await admin.from("profiles").update({ role: "team" }).eq("id", p.id);
  const { error } = await admin.from("team_members").upsert({
    profile_id: p.id, title: title.slice(0, 80) || "Speaking coach", skills: skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8), active,
  }, { onConflict: "profile_id" });
  if (error) return fail("Could not save the team member.");
  await audit(me.id, "team_member.saved", "team_members", p.id, { active });
  revalidatePath("/admin/live");
  return { ok: true, message: "Team member saved." };
}

/* ---------- money ---------- */
export async function savePriceAction(kind: "plan" | "session", id: string, rupees: number, active: boolean): Promise<AdminResult> {
  const me = await requireArea("money");
  if (!Number.isFinite(rupees) || rupees < 0 || rupees > 100000) return fail("Enter a price between 0 and 100000 rupees.");
  const admin = createServiceSupabase();
  const paise = Math.round(rupees * 100);
  const { error } = kind === "plan"
    ? await admin.from("plans").update({ amount_paise: paise, is_active: active }).eq("id", id)
    : await admin.from("session_prices").update({ amount_paise: paise, is_active: active }).eq("id", id);
  if (error) return fail("Could not save the price.");
  await audit(me.id, "price.changed", kind === "plan" ? "plans" : "session_prices", id, { paise, active });
  revalidatePath("/pricing");
  return { ok: true, message: "Price saved. New orders use it from now on." };
}

const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/),
  percentOff: z.coerce.number().int().min(1).max(100).optional(),
  amountOffRupees: z.coerce.number().min(1).max(100000).optional(),
  maxRedemptions: z.coerce.number().int().min(1).max(100000).optional(),
  validUntil: z.string().optional(),
});

export async function createCouponAction(input: unknown): Promise<AdminResult> {
  const me = await requireArea("money");
  const parsed = couponSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the coupon.");
  const v = parsed.data;
  if (!v.percentOff === !v.amountOffRupees) return fail("Use either a percentage or a flat amount, not both.");
  const admin = createServiceSupabase();
  const { error } = await admin.from("coupons").insert({
    code: v.code,
    percent_off: v.percentOff ?? null,
    amount_off_paise: v.amountOffRupees ? Math.round(v.amountOffRupees * 100) : null,
    max_redemptions: v.maxRedemptions ?? null,
    valid_until: v.validUntil ? new Date(`${v.validUntil}T23:59:59+05:30`).toISOString() : null,
  });
  if (error) return fail("Could not create the coupon. The code may already exist.");
  await audit(me.id, "coupon.created", "coupons", v.code, {});
  return { ok: true, message: "Coupon created." };
}

export async function toggleCouponAction(code: string, active: boolean): Promise<AdminResult> {
  const me = await requireArea("money");
  const admin = createServiceSupabase();
  const { error } = await admin.from("coupons").update({ is_active: active }).eq("code", code);
  if (error) return fail("Could not update the coupon.");
  await audit(me.id, "coupon.toggled", "coupons", code, { active });
  return { ok: true };
}

/* ---------- guarantee claims ---------- */
export async function decideGuaranteeAction(claimId: string, approve: boolean): Promise<AdminResult> {
  const me = await requireArea("guarantee");
  const admin = createServiceSupabase();
  const { data: claim } = await admin.from("progress_guarantee_claims").select("id, user_id, status").eq("id", claimId).maybeSingle();
  if (!claim || claim.status !== "pending") return fail("This claim is already decided.");
  if (approve) {
    // A free month is a Plus subscription with no order (no money changes hands).
    const now = new Date();
    const end = new Date(now.getTime() + 30 * 86400000);
    const { error: subErr } = await admin.from("subscriptions").insert({
      user_id: claim.user_id, plan_id: "plus_monthly", status: "active",
      current_period_start: now.toISOString(), current_period_end: end.toISOString(),
    });
    if (subErr) return fail("Could not grant the free month.");
  }
  await admin.from("progress_guarantee_claims").update({
    status: approve ? "approved" : "rejected", decided_by: me.id, decided_at: new Date().toISOString(),
  }).eq("id", claimId);
  await audit(me.id, approve ? "guarantee.approved" : "guarantee.rejected", "progress_guarantee_claims", claimId, {});
  revalidatePath("/admin/guarantee");
  return { ok: true, message: approve ? "Free month granted." : "Claim rejected." };
}
