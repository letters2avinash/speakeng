import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/** Right of access: returns the learner's own data as JSON. RLS limits every query to their own rows. */
export async function GET() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const uid = auth.user.id;
  const [profile, attempts, scores, progress, practice, posts, messages, notifications, orders] = await Promise.all([
    supabase.from("profiles").select("id, display_name, handle, bio, level, age_band, consent_status, visibility, preferred_vernacular, streak_days, created_at").eq("id", uid).maybeSingle(),
    supabase.from("speaking_attempts").select("id, question_id, task_type_id, duration_ms, mode, status, created_at").eq("user_id", uid),
    supabase.from("speaking_scores").select("attempt_id, overall, clarity, fluency, rhythm_stress, grammar, vocabulary, relevance, confidence, created_at, attempt_id").order("created_at"),
    supabase.from("lesson_progress").select("lesson_id, completed_at").eq("user_id", uid),
    supabase.from("daily_practice").select("practice_date, attempts").eq("user_id", uid),
    supabase.from("posts").select("id, body, visibility, created_at, deleted_at").eq("author_id", uid),
    supabase.from("messages").select("id, conversation_id, body, created_at").eq("sender_id", uid),
    supabase.from("notifications").select("id, kind, created_at, read_at").eq("user_id", uid),
    supabase.from("orders").select("id, kind, item_id, total_paise, status, created_at").eq("user_id", uid),
  ]);
  const myAttemptIds = new Set((attempts.data ?? []).map((a) => a.id));
  const payload = {
    exported_at: new Date().toISOString(),
    note: "Your SpeakEng data. Speaking recordings are not included here; ask us if you want them.",
    profile: profile.data,
    speaking_attempts: attempts.data ?? [],
    speaking_scores: (scores.data ?? []).filter((s) => myAttemptIds.has(s.attempt_id)),
    lesson_progress: progress.data ?? [],
    daily_practice: practice.data ?? [],
    posts: posts.data ?? [],
    messages_sent: messages.data ?? [],
    notifications: notifications.data ?? [],
    orders: orders.data ?? [],
  };
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="speakeng-data-${uid.slice(0, 8)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
