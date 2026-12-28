/**
 * XP and levels, worked out from scored answers, so no database change is needed.
 * Each scored answer earns XP equal to a tenth of its score (a 90 earns 9 XP),
 * and every 100 XP is one level.
 */
export const XP_PER_LEVEL = 100;

export function xpForScores(overalls: number[]): number {
  return Math.round(overalls.reduce((sum, s) => sum + s / 10, 0));
}

export function levelFor(xp: number): { level: number; into: number; progress: number } {
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const into = xp % XP_PER_LEVEL;
  return { level, into, progress: into / XP_PER_LEVEL };
}
