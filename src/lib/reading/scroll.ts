/** Reading speed maths. Lines are about 10 words; each line is 32px tall. */
export const WORDS_PER_LINE = 10;
export const LINE_PX = 32;
export const DEFAULT_WPM = 150;
export const WPM_STEP = 5;
export const WPM_MIN = 50;
export const WPM_MAX = 400;

export function pxPerSecond(wpm: number): number {
  const linesPerMinute = wpm / WORDS_PER_LINE;
  return (linesPerMinute * LINE_PX) / 60;
}

export function clampWpm(wpm: number): number {
  const stepped = Math.round(wpm / WPM_STEP) * WPM_STEP;
  return Math.min(WPM_MAX, Math.max(WPM_MIN, stepped));
}

export function countWords(paragraphs: string[]): number {
  return paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
}
