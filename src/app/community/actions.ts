"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { notify } from "@/lib/notify";

export type SocialResult = { ok: true; message?: string } | { ok: false; message: string };

const TEXT_ERR = "That did not save. Check it and try again.";

const postSchema = z.object({
  body: z.string().trim().max(1000),
  mediaPath: z.string().max(300).optional(),
  mediaKind: z.enum(["image", "audio"]).optional(),
  visibility: z.enum(["public", "friends"]).default("public"),
  scoreCardId: z.string().uuid().optional(),
});

export async function createPostAction(input: unknown): Promise<SocialResult & { id?: string }> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to post." };
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Add some text or a photo or voice clip." };
  const v = parsed.data;
  if (!v.body && !v.mediaPath) return { ok: false, message: "Add some text or a photo or voice clip." };
  if (v.mediaPath && (!v.mediaPath.startsWith(`${me.id}/`) || v.mediaPath.includes(".."))) return { ok: false, message: "Invalid upload." };
  if (me.is_minor && me.consent_status !== "verified") return { ok: false, message: "Posting opens once your guardian confirms consent." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("posts")
    .insert({
      author_id: me.id,
      body: v.body,
      media_path: v.mediaPath ?? null,
      media_kind: v.mediaKind ?? null,
      visibility: me.is_minor ? "friends" : v.visibility,
      score_card_id: v.scoreCardId ?? null,
    })
    .select("id")
    .single();
  if (error || !data) {
    return { ok: false, message: error?.message.includes("RATE_LIMITED") ? "You are posting too fast. Try again in a few minutes." : error?.message.includes("CONTENT_BLOCKED") ? "This post contains words we do not allow." : TEXT_ERR };
  }
  revalidatePath("/community");
  return { ok: true, id: data.id };
}

export async function toggleLikeAction(postId: string, liked: boolean): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to like posts." };
  const supabase = await createServerSupabase();
  const { error } = liked
    ? await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", me.id)
    : await supabase.from("post_likes").insert({ post_id: postId, user_id: me.id });
  if (error) return { ok: false, message: TEXT_ERR };
  if (!liked) {
    const admin = createServiceSupabase();
    const { data: post } = await admin.from("posts").select("author_id").eq("id", postId).maybeSingle();
    if (post && post.author_id !== me.id) await notify(post.author_id as string, "post_like", { url: "/community", preview: `${me.display_name} liked your post` }, me.id);
  }
  return { ok: true };
}

const commentSchema = z.object({ postId: z.string().uuid(), body: z.string().trim().min(1).max(500), parentId: z.string().uuid().optional() });

export async function addCommentAction(input: unknown): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to comment." };
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Write a comment first." };
  if (me.is_minor && me.consent_status !== "verified") return { ok: false, message: "Comments open once your guardian confirms consent." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("comments")
    .insert({ post_id: parsed.data.postId, author_id: me.id, body: parsed.data.body, parent_id: parsed.data.parentId ?? null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: error?.message.includes("CONTENT_BLOCKED") ? "This comment contains words we do not allow." : TEXT_ERR };
  const admin = createServiceSupabase();
  const { data: post } = await admin.from("posts").select("author_id").eq("id", parsed.data.postId).maybeSingle();
  if (post && post.author_id !== me.id) await notify(post.author_id as string, "post_reply", { url: "/community", preview: `${me.display_name} commented` }, me.id);
  revalidatePath("/community");
  return { ok: true };
}

export async function reportAction(input: { targetType: "post" | "comment" | "profile" | "message"; targetId: string; reason: string; details?: string }): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to report." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("report_content", {
    p_type: input.targetType,
    p_id: input.targetId,
    p_reason: input.reason,
    p_details: (input.details ?? "").slice(0, 500),
  });
  if (error) return { ok: false, message: error.message.includes("RATE_LIMITED") ? "Too many reports. Try again later." : "We could not send the report." };
  return { ok: true, message: "Thank you. Our team will review it." };
}

export async function blockAction(userId: string): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("block_user", { p_other: userId });
  if (error) return { ok: false, message: "We could not block this learner." };
  revalidatePath("/community");
  return { ok: true, message: "Blocked. They can no longer see your profile or contact you." };
}

export async function followAction(userId: string, follow: boolean): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to follow." };
  const supabase = await createServerSupabase();
  const { error } = follow
    ? await supabase.from("follows").insert({ follower_id: me.id, followee_id: userId })
    : await supabase.from("follows").delete().eq("follower_id", me.id).eq("followee_id", userId);
  if (error) return { ok: false, message: TEXT_ERR };
  return { ok: true };
}

export async function friendRequestAction(userId: string): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("send_friend_request", { p_to: userId });
  if (error) return { ok: false, message: error.message.includes("ALREADY_FRIENDS") ? "You are already friends." : "We could not send the request." };
  await notify(userId, "friend_request", { url: "/notifications", preview: `${me.display_name} wants to connect` }, me.id);
  return { ok: true, message: "Request sent." };
}

export async function respondFriendAction(requestId: string, accept: boolean): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createServerSupabase();
  if (accept) {
    const { error } = await supabase.rpc("accept_friend_request", { p_request: requestId });
    if (error) return { ok: false, message: "We could not accept the request." };
  } else {
    await supabase.from("friend_requests").update({ status: "declined", responded_at: new Date().toISOString() }).eq("id", requestId);
  }
  revalidatePath("/notifications");
  return { ok: true };
}

export async function subscribeTeacherAction(teacherId: string, subscribe: boolean): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in to subscribe." };
  const supabase = await createServerSupabase();
  const { error } = subscribe
    ? await supabase.from("teacher_subscriptions").insert({ subscriber_id: me.id, teacher_id: teacherId })
    : await supabase.from("teacher_subscriptions").delete().eq("subscriber_id", me.id).eq("teacher_id", teacherId);
  if (error) return { ok: false, message: TEXT_ERR };
  return { ok: true };
}

export async function recordShareAction(postId: string, channel: string): Promise<SocialResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: true };
  const allowed = ["feed", "friends", "whatsapp", "facebook", "linkedin", "instagram", "x", "native", "link"];
  if (!allowed.includes(channel)) return { ok: false, message: "Unknown channel." };
  const supabase = await createServerSupabase();
  await supabase.from("post_shares").insert({ post_id: postId, user_id: me.id, channel });
  return { ok: true };
}
