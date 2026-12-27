import { describe, it, expect } from "vitest";
import { unlockedLessonIds, courseProgress, quizScorePct, quizPassed } from "@/lib/lms/progress";

describe("sequential unlock", () => {
  const seq = ["a", "b", "c"];
  it("opens only the first lesson for a new learner", () => {
    expect([...unlockedLessonIds(seq, new Set())]).toEqual(["a"]);
  });
  it("opens the next lesson only after the previous one is complete", () => {
    expect([...unlockedLessonIds(seq, new Set(["a"]))]).toEqual(["a", "b"]);
    // "c" stays locked until "b" is complete.
    expect(unlockedLessonIds(seq, new Set(["a"])).has("c")).toBe(false);
  });
  it("opens everything once all are complete", () => {
    expect(unlockedLessonIds(seq, new Set(seq)).size).toBe(3);
  });
  it("handles an empty course", () => {
    expect(unlockedLessonIds([], new Set()).size).toBe(0);
  });
});

describe("course progress", () => {
  it("counts completed lessons and rounds down", () => {
    expect(courseProgress(["a", "b", "c"], new Set(["a"]))).toEqual({ done: 1, total: 3, pct: 33, complete: false });
  });
  it("is complete only when every lesson is done", () => {
    expect(courseProgress(["a", "b"], new Set(["a", "b"])).complete).toBe(true);
  });
  it("an empty course is not complete", () => {
    expect(courseProgress([], new Set())).toMatchObject({ pct: 0, complete: false });
  });
});

describe("quiz scoring", () => {
  it("rounds the score down, as the database does", () => {
    expect(quizScorePct(2, 3)).toBe(66);
    expect(quizScorePct(3, 3)).toBe(100);
    expect(quizScorePct(0, 3)).toBe(0);
  });
  it("checks the pass mark", () => {
    expect(quizPassed(67, 67)).toBe(true);
    expect(quizPassed(66, 67)).toBe(false);
  });
  it("rejects impossible input", () => {
    expect(() => quizScorePct(1, 0)).toThrow(RangeError);
    expect(() => quizScorePct(4, 3)).toThrow(RangeError);
  });
});
