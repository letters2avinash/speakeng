/** Reading speed maths. Speed is set in words per minute, in steps of 5. */
export const DEFAULT_WPM = 150;
export const WPM_STEP = 5;
export const WPM_MIN = 50;
export const WPM_MAX = 400;

export function clampWpm(wpm: number): number {
  const stepped = Math.round(wpm / WPM_STEP) * WPM_STEP;
  return Math.min(WPM_MAX, Math.max(WPM_MIN, stepped));
}

/**
 * Pixels per second so that a line of text rises at the chosen reading speed.
 * linePx is the rendered height of one line; wordsPerLine is measured from the text.
 */
export function pxPerSecond(wpm: number, linePx: number, wordsPerLine: number): number {
  return (wpm / 60) * (linePx / wordsPerLine);
}

export function countWords(paragraphs: string[]): number {
  return paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
}
