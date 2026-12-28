"use client";

/**
 * Reads text aloud with the device's voice. Prefers a natural-sounding English voice when the device has one.
 * Warmer pace and pitch than the default. A recorded human voice can replace this later.
 */
let cachedVoice: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const preferred = [/natural/i, /neural/i, /premium/i, /enhanced/i, /google/i, /samantha|karen|daniel/i];
  for (const rx of preferred) {
    const v = english.find((x) => rx.test(x.name));
    if (v) return (cachedVoice = v);
  }
  return (cachedVoice = english[0] ?? null);
}

export function speakText(text: string, lang = "en-IN") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.95;
  u.pitch = 1.05;
  const voice = pickVoice();
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
  return true;
}
