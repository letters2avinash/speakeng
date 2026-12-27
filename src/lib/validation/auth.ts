import { z } from "zod";
import { LOCALES } from "@/lib/i18n/locales";

const vernacularCodes = LOCALES.filter((l) => l.code !== "en").map((l) => l.code) as [string, ...string[]];

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(1, "Enter your name").max(60),
    email: z.email("Enter a valid email").max(254),
    password: z.string().min(8, "Use at least 8 characters").max(128),
    age: z.coerce.number().int().min(0).max(120),
    guardianEmail: z.string().trim().max(254).optional().or(z.literal("")),
    preferredVernacular: z.enum(vernacularCodes).optional(),
    acceptTerms: z.literal("on", { error: "Accept the terms to continue" }),
  })
  .superRefine((v, ctx) => {
    if (v.age >= 13 && v.age < 18) {
      const parsed = z.email().safeParse(v.guardianEmail ?? "");
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", path: ["guardianEmail"], message: "A parent or guardian email is needed for learners under 18" });
      }
    }
  });

export const signInSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  handle: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{3,24}$/, "3 to 24 letters, numbers or underscores, in lower case")
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(300).optional(),
  preferredVernacular: z.enum(vernacularCodes).optional().or(z.literal("")),
  visibility: z.enum(["public", "private"]).optional(),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
