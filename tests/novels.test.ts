import { describe, expect, it } from "vitest";
import { NOVELS } from "@/content/reading/novels";

describe("reading novels", () => {
  it("each novel has 50 chapters of at least 250 words", () => {
    for (const novel of NOVELS) {
      expect(novel.chapters.length, novel.slug).toBe(50);
      for (const c of novel.chapters) {
        const words = c.paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
        expect(words, `${novel.slug} chapter ${c.no}`).toBeGreaterThanOrEqual(250);
      }
    }
  });
});
