import "server-only";
import { createServiceSupabase } from "@/lib/supabase/server";
import { parseWav, MAX_UPLOAD_BYTES } from "@/lib/audio/wav";
import { buildFeedback, pronunciationCostMicroUsd } from "./scoring";
import { mockPronunciation, mockJudge } from "./mock";
import { azurePronunciation, azureTranscribe } from "./azure";
import { geminiJudge, judgePrompt, geminiPronunciation } from "./gemini";
import type { ScoringMode, PronunciationResult, JudgeResult } from "./types";

/** Tasks where the learner reads known text. Every other task is unscripted. */
const SCRIPTED_TASKS = new Set(["Echo Chamber", "Clear Voice Reading", "Pronunciation Manual"]);

export type ScoreOutcome =
  | { ok: true; attemptId: string; overall: number; band: string; isMock: boolean; feedback: ReturnType<typeof buildFeedback> }
  | { ok: false; attemptId: string; code: "BAD_AUDIO" | "AUDIO_MISSING" | "ENGINE_UNAVAILABLE" | "NOT_FOUND" };

/** Chooses providers from env. Missing keys fall back to mock, and the result says so (is_mock). */
export function providerChoice(env: Record<string, string | undefined> = process.env) {
  const wantAzure = (env.SPEECH_PRONUNCIATION_PROVIDER ?? "mock") === "azure";
  const wantGeminiPron = (env.SPEECH_PRONUNCIATION_PROVIDER ?? "mock") === "gemini";
  const wantGemini = (env.SPEECH_JUDGE_PROVIDER ?? "mock") === "gemini";
  const pronunciation = wantAzure && env.AZURE_SPEECH_KEY ? ("azure" as const) : wantGeminiPron && env.GEMINI_API_KEY ? ("gemini" as const) : ("mock" as const);
  return {
    pronunciation,
    judge: wantGemini && env.GEMINI_API_KEY ? ("gemini" as const) : ("mock" as const),
  };
}

/**
 * Scores one attempt end to end: fetch audio, validate the WAV, run both engines, compose the score,
 * store it. Real engine errors fail the attempt. They never produce a fake score for a learner.
 */
export async function scoreAttempt(attemptId: string, mode: ScoringMode): Promise<ScoreOutcome> {
  const admin = createServiceSupabase();
  const { data: attempt } = await admin
    .from("speaking_attempts")
    .select("id, user_id, question_id, task_type_id, audio_path, duration_ms, bytes, status")
    .eq("id", attemptId)
    .maybeSingle();
  if (!attempt) return { ok: false, attemptId, code: "NOT_FOUND" };

  const [{ data: q }, { data: task }] = await Promise.all([
    admin.from("speaking_questions").select("prompt_text, context_text, target_keywords").eq("id", attempt.question_id).single(),
    admin.from("speaking_task_types").select("name, instructions").eq("id", attempt.task_type_id).single(),
  ]);
  if (!q || !task) return { ok: false, attemptId, code: "NOT_FOUND" };

  const { data: blob, error: dlErr } = await admin.storage.from("speaking-audio").download(attempt.audio_path);
  if (dlErr || !blob) return fail(admin, attemptId, "AUDIO_MISSING");
  const wav = new Uint8Array(await blob.arrayBuffer());
  if (wav.length > MAX_UPLOAD_BYTES) return fail(admin, attemptId, "BAD_AUDIO");
  let info;
  try {
    info = parseWav(wav);
  } catch {
    return fail(admin, attemptId, "BAD_AUDIO");
  }
  const seconds = info.durationMs / 1000;
  if (seconds <= 0) return fail(admin, attemptId, "BAD_AUDIO");

  const choice = providerChoice();
  const keywords = (q.target_keywords as string[]) ?? [];
  const scripted = SCRIPTED_TASKS.has(task.name as string);
  const region = process.env.AZURE_SPEECH_REGION ?? "centralindia";

  let pron: PronunciationResult;
  let judge: JudgeResult;
  try {
    // Scripted tasks have a reference text. Unscripted tasks use the learner's own transcript as the reference.
    const referenceText = scripted
      ? (q.prompt_text as string).replace(/^Repeat:\s*/, "")
      : choice.pronunciation === "azure"
        ? await azureTranscribe(wav, { key: process.env.AZURE_SPEECH_KEY!, region })
        : "mock transcript";
    // The two checks run at the same time, so the learner waits for the slower one, not both.
    const pronP: Promise<PronunciationResult> =
      choice.pronunciation === "azure"
        ? azurePronunciation(wav, referenceText, { key: process.env.AZURE_SPEECH_KEY!, region })
        : choice.pronunciation === "gemini"
          ? geminiPronunciation(wav, "audio/wav", scripted ? referenceText : null, seconds, {
              key: process.env.GEMINI_API_KEY!,
              model: process.env.GEMINI_JUDGE_MODEL ?? "gemini-2.5-flash",
            })
          : Promise.resolve(mockPronunciation(wav, referenceText));
    const judgeP: Promise<JudgeResult> =
      choice.judge === "gemini"
        ? geminiJudge(
            wav,
            "audio/wav",
            judgePrompt({ name: task.name as string, instructions: task.instructions as string }, q.prompt_text as string, mode),
            seconds,
            { key: process.env.GEMINI_API_KEY!, model: process.env.GEMINI_JUDGE_MODEL ?? "gemini-2.5-flash" },
          )
        : Promise.resolve(
            mockJudge(wav, {
              task: task.name as string,
              question: q.prompt_text as string,
              keywords,
              echoTarget: task.name === "Echo Chamber" ? (q.prompt_text as string) : undefined,
              durationSeconds: seconds,
            }),
          );
    [pron, judge] = await Promise.all([pronP, judgeP]);
  } catch (e) {
    const detail = (e as Error).message ?? "unknown";
    console.error("speech engine failed", { attemptId, message: detail });
    return fail(admin, attemptId, "ENGINE_UNAVAILABLE", detail);
  }

  // Scripted tasks: the model answer is the text itself. Echo Chamber repeats the sentence, so a new paragraph makes no sense.
  if (scripted) {
    judge = { ...judge, modelAnswer: (q.prompt_text as string).replace(/^Repeat:\s*/, "") };
  }

  const feedback = buildFeedback(pron, judge, mode);
  const isMock = pron.isMock || judge.isMock;
  const cost = (pron.isMock ? 0 : pron.engine.startsWith("azure") ? pronunciationCostMicroUsd(seconds) : 0) + judge.costMicroUsd;

  const { error: insErr } = await admin.from("speaking_scores").insert({
    attempt_id: attemptId,
    overall: feedback.overall,
    clarity: feedback.sub.clarity,
    fluency: feedback.sub.fluency,
    rhythm_stress: feedback.sub.rhythmStress,
    grammar: feedback.sub.grammar,
    vocabulary: feedback.sub.vocabulary,
    relevance: feedback.sub.relevance,
    confidence: feedback.sub.confidence,
    feedback: {
      band: feedback.band,
      mode,
      fixes: feedback.fixes,
      words: feedback.words ?? null,
      modelAnswer: feedback.modelAnswer,
      counts: { fillers: judge.fillers, pauses: judge.pauses, restarts: judge.restarts },
      issues: pron.issues.slice(0, 20),
      notice: isMock ? "Demo scoring: not a real assessment." : null,
    },
    pronunciation_engine: pron.engine,
    judge_engine: judge.engine,
    is_mock: isMock,
    cost_micro_usd: cost,
  });
  if (insErr) return fail(admin, attemptId, "ENGINE_UNAVAILABLE", `insert: ${insErr.message}`);

  await admin.from("speaking_attempts").update({ status: "scored", scored_at: new Date().toISOString() }).eq("id", attemptId);
  return { ok: true, attemptId, overall: feedback.overall, band: feedback.band, isMock, feedback };
}

async function fail(admin: ReturnType<typeof createServiceSupabase>, attemptId: string, code: "BAD_AUDIO" | "AUDIO_MISSING" | "ENGINE_UNAVAILABLE", detail?: string) {
  // The detail keeps the real cause (for example an HTTP status) so failures can be diagnosed from the database.
  const stored = detail ? `${code}: ${detail}`.slice(0, 200) : code;
  await admin.from("speaking_attempts").update({ status: "failed", error_code: stored }).eq("id", attemptId);
  return { ok: false as const, attemptId, code };
}
