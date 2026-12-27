/**
 * Pure progress rules. The database enforces the same rules (is_lesson_unlocked, complete_lesson).
 * These functions let the UI draw locks and progress without a round trip, and they are unit tested.
 */

/** Lessons in learning order. Index 0 is always open. Each later lesson opens when the one before it is complete. */
export function unlockedLessonIds(sequence: readonly string[], completed: ReadonlySet<string>): Set<string> {
  const open = new Set<string>();
  sequence.forEach((id, i) => {
    if (i === 0 || completed.has(sequence[i - 1]!)) open.add(id);
  });
  return open;
}

export function courseProgress(sequence: readonly string[], completed: ReadonlySet<string>) {
  const total = sequence.length;
  const done = sequence.filter((id) => completed.has(id)).length;
  const pct = total === 0 ? 0 : Math.floor((done * 100) / total);
  return { done, total, pct, complete: total > 0 && done === total };
}

/** Score as a percentage, rounded down, the same way submit_quiz() computes it. */
export function quizScorePct(correct: number, total: number): number {
  if (total <= 0) throw new RangeError("quiz has no questions");
  if (correct < 0 || correct > total) throw new RangeError("correct out of range");
  return Math.floor((correct * 100) / total);
}

export function quizPassed(scorePct: number, passMarkPct: number): boolean {
  return scorePct >= passMarkPct;
}
