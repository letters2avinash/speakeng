import { describe, it, expect } from "vitest";
import { AREAS } from "@/lib/admin/guard";

describe("admin area permissions", () => {
  it("only admins reach money, users, content, live, guarantee and analytics", () => {
    for (const area of ["money", "users", "content", "live", "guarantee", "analytics"] as const) {
      expect(AREAS[area]).toEqual(["admin"]);
    }
  });
  it("moderators reach only scoring review and moderation", () => {
    const moderatorAreas = (Object.keys(AREAS) as Array<keyof typeof AREAS>).filter((a) => (AREAS[a] as readonly string[]).includes("moderator"));
    expect(moderatorAreas.sort()).toEqual(["moderation", "scoring"]);
  });
  it("learners and team members reach no admin area", () => {
    for (const area of Object.keys(AREAS) as Array<keyof typeof AREAS>) {
      expect(AREAS[area] as readonly string[]).not.toContain("learner");
      expect(AREAS[area] as readonly string[]).not.toContain("team");
    }
  });
});
