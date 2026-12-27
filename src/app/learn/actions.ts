"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";

export type ActionResult<T = unknown> = { ok: true; data?: T } | { ok: false; error: string };

const messages: Record<string, string> = {
  LOCKED: "Finish the previous lesson to unlock this.",
  QUIZ_NOT_PASSED: "Pass the quiz to complete this lesson.",
  NOT_AUTHENTICATED: "Sign in to save your progress.",
  COURSE_NOT_COMPLETE: "Complete every lesson to get your certificate.",
};

function friendly(message: string): string {
  const key = Object.keys(messages).find((k) => message.includes(k));
  return key ? messages[key]! : "Something went wrong. Please try again.";
}

/** Grades one exercise. The answer key never leaves the database. */
export async function gradeExerciseAction(exerciseId: string, answer: unknown): Promise<ActionResult<{ correct: boolean }>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("grade_exercise", { p_exercise: exerciseId, p_answer: answer as never });
  if (error) return { ok: false, error: friendly(error.message) };
  return { ok: true, data: { correct: Boolean(data) } };
}

export async function submitQuizAction(quizId: string, answers: number[], lessonPath: string): Promise<ActionResult<{ score_pct: number; passed: boolean; correct: number; total: number }>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("submit_quiz", { p_quiz: quizId, p_answers: answers });
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath(lessonPath);
  return { ok: true, data: data as { score_pct: number; passed: boolean; correct: number; total: number } };
}

export async function completeLessonAction(lessonId: string, coursePath: string): Promise<ActionResult> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("complete_lesson", { p_lesson: lessonId });
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath(coursePath);
  return { ok: true };
}

export async function issueCertificateAction(courseId: string, coursePath: string): Promise<ActionResult<{ code: string }>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("issue_certificate", { p_course: courseId });
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath(coursePath);
  return { ok: true, data: data as { code: string } };
}
