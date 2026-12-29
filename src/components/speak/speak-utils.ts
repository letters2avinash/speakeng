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

/** Plays a listening question by its id, so the sentence is never sent to the browser. */
export async function playQuestion(id: string) {
  if (typeof window === "undefined") return;
  current?.pause();
  window.speechSynthesis?.cancel();
  try {
    const res = await fetch(`/api/tts-question?id=${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(String(res.status));
    const url = URL.createObjectURL(await res.blob());
    const audio = new Audio(url);
    current = audio;
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  } catch {
    // No device-voice fallback here: it would need the sentence text in the browser.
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
