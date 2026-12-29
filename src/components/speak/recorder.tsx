"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useEffect, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { recordingToWav, preferredRecordingMime } from "@/lib/audio/client";
import { submitAttemptAction, type SubmitResult } from "@/app/speak/actions";
import { FeedbackCard, type FeedbackView } from "./feedback-card";
import { ScoreFeedback } from "./score-feedback";
import { speakText, playQuestion, prefetchQuestion } from "./speak-utils";
import { ScenePhoto } from "./scene-photo";
import { ShareScore } from "./share-score";

export type TaskView = { slug: string; name: string; instructions: string; prepSeconds: number; maxSeconds: number; isListening: boolean };
/** Same size for Start, Previous and Next on every speaking activity. */
const NAV_BTN = "flex h-11 w-full items-center justify-center rounded-xl border-2 px-4 text-sm font-semibold sm:w-36";

export type QuestionView = { id: string; prompt: string; context: string };

type Phase = "ready" | "prep" | "recording" | "review" | "submitting" | "result";

/** Records one answer, converts it to WAV in the browser, uploads it, and shows the score. */
/** One question at a time. The page loads only this question, so answers are never sent to the browser early. */
export function Recorder({ task, question, strictEnabled, userId, previewMock, prevHref, nextHref }: { task: TaskView; question: QuestionView; strictEnabled: boolean; userId: string; previewMock: boolean; prevHref: string; nextHref: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("ready");
  const [seconds, setSeconds] = useState(0);
  const [mode, setMode] = useState<"standard" | "strict">("standard");
  const [error, setError] = useState<string | null>(null);
  const [wav, setWav] = useState<{ blob: Blob; durationMs: number; url: string } | null>(null);
  const [result, setResult] = useState<Extract<SubmitResult, { ok: true }> | null>(null);
  const [showContext, setShowContext] = useState(true);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const q = question;

  // Listening tasks: load the audio for this question now, so Play starts at once.
  useEffect(() => {
    if (task.isListening) prefetchQuestion(q.id);
  }, [q.id, task.isListening]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (wav) URL.revokeObjectURL(wav.url);
  }, [wav]);

  // Prep countdown, then recording countdown.
  useEffect(() => {
    if (phase !== "prep" && phase !== "recording") return;
    const limit = phase === "prep" ? task.prepSeconds : task.maxSeconds;
    if (phase === "prep" && limit === 0) {
      void startRecording();
      return;
    }
    setSeconds(limit);
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          window.clearInterval(id);
          if (phase === "prep") void startRecording();
          else stopRecording();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (task.slug === "story-relay" && phase === "prep") setShowContext(true);
  }, [phase, task.slug]);

  async function begin() {
    setError(null);
    setResult(null);
    setWav(null);
    if (task.prepSeconds > 0) setPhase("prep");
    else await startRecording();
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const mime = preferredRecordingMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = async () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        try {
          const converted = await recordingToWav(blob);
          setWav({ blob: converted.wav, durationMs: converted.durationMs, url: URL.createObjectURL(converted.wav) });
          setPhase("review");
        } catch {
          setError("We could not process that recording. Please record again.");
          setPhase("ready");
        }
      };
      recorderRef.current = rec;
      rec.start();
      setPhase("recording");
    } catch {
      setError("Microphone access was blocked. Allow it in your browser settings to record.");
      setPhase("ready");
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }

  async function submit() {
    if (!wav) return;
    setPhase("submitting");
    setError(null);
    const supabase = createBrowserSupabase();
    const path = `${userId}/${crypto.randomUUID()}.wav`;
    const { error: upErr } = await supabase.storage.from("speaking-audio").upload(path, wav.blob, { contentType: "audio/wav", upsert: false });
    if (upErr) {
      setError("Upload failed. Check your connection and try again.");
      setPhase("review");
      return;
    }
    const r = await submitAttemptAction({
      questionId: q.id,
      audioPath: path,
      durationMs: wav.durationMs,
      bytes: wav.blob.size,
      mode,
    });
    if (r.ok) {
      setResult(r);
      setPhase("result");
    } else {
      setError(r.error);
      setPhase("review");
    }
  }

  function next() {
    setResult(null);
    setWav(null);
    setPhase("ready");
    router.push(nextHref);
  }

  const showPrompt = !(task.slug === "story-relay" && phase === "prep" && !showContext) && !task.isListening;

  return (
    <div className="space-y-6">
      {previewMock && (
        <p role="note" className="rounded-lg bg-accent-100 p-3 text-sm">Demo scoring is on. Scores are generated for testing and are not real assessments.</p>
      )}

      <article className="rounded-3xl border border-ink-200 p-5 md:p-8">
        <p className="text-sm text-ink-500">{task.instructions}</p>
        {task.isListening ? (
          <div className="mt-4">
            <button type="button" onClick={() => playQuestion(q.id)} className="min-h-10 rounded-xl border border-ink-950 px-5 font-semibold">
              Play the sentence
            </button>
            <p className="mt-2 text-xs text-ink-500">The sentence is read aloud by our voice. Replay as often as you like.</p>
          </div>
        ) : showPrompt ? (
          task.slug === "scene-sketch" ? (
            // The picture is the only prompt, so the learner describes what they see in their own words.
            <div className="mt-4"><ScenePhoto text={q.prompt} /></div>
          ) : (
            <p className="mt-4 text-xl leading-relaxed md:text-2xl">{q.prompt}</p>
          )
        ) : null}
        {q.context && task.slug !== "scene-sketch" && (task.slug !== "story-relay" || phase !== "recording") && showPrompt && (
          <p className="mt-3 text-ink-700">{q.context}</p>
        )}
        {task.slug === "story-relay" && phase === "prep" && (
          <p className="mt-4 text-ink-700">{showContext ? q.context : "The story is hidden. Retell it from memory."}</p>
        )}
        {task.slug === "story-relay" && phase === "prep" && (
          <button type="button" onClick={() => setShowContext((s) => !s)} className="mt-2 text-sm underline">
            {showContext ? "Hide the story" : "Show the story"}
          </button>
        )}
      </article>

      {error && <p role="alert" className="rounded-lg bg-danger-100 p-3 text-sm text-danger-600">{error}</p>}

      {(phase === "ready" || phase === "prep" || phase === "recording") && (
        <div className="flex flex-wrap items-center gap-4">
          {phase === "ready" && (
            <div className="grid w-full grid-cols-3 gap-3 sm:flex sm:w-auto">
              <button type="button" onClick={begin} className={`${NAV_BTN} border-danger-600 bg-danger-600 text-white hover:bg-danger-700`}>
                Start
              </button>
              <Link href={prevHref} className={`${NAV_BTN} border-ink-300 bg-white text-ink-900 hover:border-ink-950`}>
                Previous
              </Link>
              <Link href={nextHref} className={`${NAV_BTN} border-ink-300 bg-white text-ink-900 hover:border-ink-950`}>
                Next
              </Link>
            </div>
          )}
          {phase === "prep" && (
            <p className="text-lg" aria-live="polite">Prep: <span className="font-semibold tabular-nums">{seconds}s</span></p>
          )}
          {phase === "recording" && (
            <>
              <p className="flex items-center gap-2 text-lg font-semibold" aria-live="polite">
                <span className="h-3 w-3 animate-pulse rounded-full bg-danger-600" aria-hidden="true" /> Recording <span className="tabular-nums">{seconds}s left</span>
              </p>
              <button type="button" onClick={stopRecording} className="min-h-14 rounded-2xl bg-ink-950 px-8 text-lg font-semibold text-white">Stop</button>
            </>
          )}
        </div>
      )}

      {phase === "review" && wav && (
        <div className="space-y-4 rounded-2xl bg-ink-50 p-4">
          <audio controls src={wav.url} className="w-full" />
          {strictEnabled && (
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" checked={mode === "strict"} onChange={(e) => setMode(e.target.checked ? "strict" : "standard")} className="h-5 w-5" />
              Strict mode (for test-takers)
            </label>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={submit} className="min-h-10 rounded-xl bg-brand-600 px-6 font-semibold text-white">Get my score</button>
            <button type="button" onClick={begin} className="min-h-10 rounded-xl border border-ink-950 px-5 font-semibold">Record again</button>
          </div>
        </div>
      )}

      {phase === "submitting" && <p role="status" className="text-ink-700" aria-live="polite">Listening to your answer…</p>}

      {phase === "result" && result && (
        <div className="space-y-6">
          <FeedbackCard result={result.feedback as FeedbackView} isMock={result.isMock} />
          {!result.isMock && <ScoreFeedback attemptId={result.attemptId} />}
          {!result.isMock && (
            <ShareScore
              attemptId={result.attemptId}
              overall={result.overall}
              card={{
                overall: result.overall,
                band: (result.feedback as FeedbackView).band,
                sub: [
                  ["Clarity", (result.feedback as FeedbackView).sub.clarity],
                  ["Fluency", (result.feedback as FeedbackView).sub.fluency],
                  ["Rhythm and stress", (result.feedback as FeedbackView).sub.rhythmStress],
                  ["Grammar", (result.feedback as FeedbackView).sub.grammar],
                  ["Vocabulary", (result.feedback as FeedbackView).sub.vocabulary],
                  ["Relevance", (result.feedback as FeedbackView).sub.relevance],
                ],
              }}
            />
          )}
          <button type="button" onClick={next} className="min-h-10 rounded-xl bg-ink-950 px-6 font-semibold text-white">Next question</button>
        </div>
      )}
    </div>
  );
}
