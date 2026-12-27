"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { ageToBand } from "@/lib/safety/age";
import { newConsentToken } from "@/lib/safety/consent-token";
import { sendEmail } from "@/lib/notify/email";
import { siteUrl, BRAND } from "@/lib/config/site";

export type OnboardingState = { error?: string } | undefined;

const schema = z.object({
  fullName: z.string().trim().min(1, "Enter your name").max(60),
  age: z.coerce.number().int().min(0).max(120),
  guardianEmail: z.string().trim().max(254).optional().or(z.literal("")),
  preferredVernacular: z.string().optional(),
  acceptTerms: z.literal("on", { error: "Accept the terms to continue" }),
});

/** Finishes a social sign-in: asks age, creates the profile, and emails the guardian for under-18s. */
export async function completeOnboardingAction(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details" };
  const v = parsed.data;
  const band = ageToBand(v.age);
  if (band === "under_13") return { error: `${BRAND.name} is for learners aged 13 and above.` };
  if (band === "13_17" && !(v.guardianEmail && v.guardianEmail.includes("@"))) {
    return { error: "A parent or guardian email is needed for learners under 18." };
  }

  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/auth/sign-in?next=/onboarding");

  const { data, error } = await supabase.rpc("complete_onboarding", {
    p_band: band,
    p_guardian_email: band === "13_17" ? v.guardianEmail! : null,
    p_name: v.fullName,
    p_vernacular: v.preferredVernacular ?? null,
  });
  if (error || !data) return { error: "We could not finish your account. Please try again." };

  if (band === "13_17") {
    const { token, hash } = newConsentToken();
    const admin = createServiceSupabase();
    await admin.from("guardian_consents").update({ token_hash: hash }).eq("child_id", auth.user.id).eq("status", "pending");
    const link = `${siteUrl()}/auth/guardian-consent?token=${token}`;
    const sent = await sendEmail({
      to: v.guardianEmail!,
      subject: `Approve ${v.fullName}'s ${BRAND.name} account`,
      text: `${v.fullName} has asked to join ${BRAND.name}, an English speaking platform by Preptician Edutech LLP.\n\nAs their parent or guardian, please confirm your consent here (link valid for 7 days):\n${link}\n\nIf you did not expect this email, ignore it. Community and messaging stay locked until you confirm.`,
    });
    await admin.from("audit_log").insert({ actor_id: auth.user.id, action: "guardian_consent.requested", entity: "guardian_consents", entity_id: auth.user.id, meta: { email_sent: sent.sent } });
  }
  redirect("/dashboard");
}
