"use client";

/**
 * Reads text aloud. Uses a Gemini voice (via /api/tts) for a natural sound.
 * If that fails, falls back to the device voice so the learner is never left in silence.
 */
let current: HTMLAudioElement | null = null;

function deviceSpeak(text: string, lang = "en-IN") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.95;
  u.pitch = 1.05;
  window.speechSynthesis.speak(u);
}

// Audio for listening questions, fetched ahead of time so Play starts at once.
const ready = new Map<string, Promise<string | null>>();

function loadQuestion(id: string): Promise<string | null> {
  let p = ready.get(id);
  if (!p) {
    p = fetch(`/api/tts-question?id=${encodeURIComponent(id)}`)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then((blob) => URL.createObjectURL(blob))
      .catch(() => {
        ready.delete(id);
        return null;
      });
    ready.set(id, p);
  }
  return p;
}

/** Starts loading a listening question's audio before the learner presses Play. */
export function prefetchQuestion(id: string) {
  if (typeof window !== "undefined") void loadQuestion(id);
}

/** Plays a listening question by its id, so the sentence is never sent to the browser. */
export async function playQuestion(id: string) {
  if (typeof window === "undefined") return;
  current?.pause();
  window.speechSynthesis?.cancel();
  const url = await loadQuestion(id);
  if (!url) return;
  const audio = new Audio(url);
  current = audio;
  try {
    await audio.play();
  } catch {
    // Playback blocked or failed: the learner can press Play again.
  }
}

export async function speakText(text: string) {
  if (typeof window === "undefined") return;
  current?.pause();
  window.speechSynthesis?.cancel();
  try {
    const res = await fetch(`/api/tts?text=${encodeURIComponent(text)}`);
    if (!res.ok) throw new Error(String(res.status));
    const url = URL.createObjectURL(await res.blob());
    const audio = new Audio(url);
    current = audio;
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  } catch {
    deviceSpeak(text);
  }
}
