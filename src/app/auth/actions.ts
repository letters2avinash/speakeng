"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { signInSchema, signUpSchema } from "@/lib/validation/auth";
import { ageToBand } from "@/lib/safety/age";
import { newConsentToken } from "@/lib/safety/consent-token";
import { sendEmail } from "@/lib/notify/email";
import { siteUrl, BRAND } from "@/lib/config/site";
import { supabaseConfigured } from "@/lib/env";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; info?: string } | undefined;

function fieldsFrom(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return { error: "Sign-up is not available yet. Please try again later." };
  const parsed = signUpSchema.safeParse(fieldsFrom(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    return { fieldErrors };
  }
  const input = parsed.data;
  const band = ageToBand(input.age);
  if (band === "under_13") {
    return { error: `${BRAND.name} is for learners aged 13 and above.` };
  }
  const ageBand = band; // "13_17" or "18_plus"

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard`,
      data: {
        full_name: input.fullName,
        age_band: ageBand,
        guardian_email: ageBand === "13_17" ? input.guardianEmail : undefined,
        preferred_vernacular: input.preferredVernacular || undefined,
      },
    },
  });
  if (error) {
    return { error: error.message.includes("already") ? "An account with this email already exists." : "We could not create your account. Please check the details." };
  }

  if (ageBand === "13_17" && data.user) {
    // Guardian consent: store only the hash of the token, email the link once.
    const { token, hash } = newConsentToken();
    const admin = createServiceSupabase();
    await admin.from("guardian_consents").update({ token_hash: hash }).eq("child_id", data.user.id).eq("status", "pending");
    const link = `${siteUrl()}/auth/guardian-consent?token=${token}`;
    const sent = await sendEmail({
      to: input.guardianEmail!,
      subject: `Approve ${input.fullName}'s ${BRAND.name} account`,
      text: `${input.fullName} has asked to join ${BRAND.name}, an English speaking platform by Preptician Edutech LLP.\n\nAs their parent or guardian, please confirm your consent here (link valid for 7 days):\n${link}\n\nIf you did not expect this email, ignore it. No account is activated without your confirmation.`,
    });
    await admin.from("audit_log").insert({
      actor_id: data.user.id,
      action: "guardian_consent.requested",
      entity: "guardian_consents",
      entity_id: data.user.id,
      meta: { email_sent: sent.sent, reason: sent.sent ? null : sent.reason },
    });
    if (!sent.sent) {
      return { info: "Account created. We could not email your guardian yet. Ask them to contact us at the email on our contact page." };
    }
  }
  redirect(`/auth/sign-in?registered=1${ageBand === "13_17" ? "&guardian=1" : ""}`);
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return { error: "Sign-in is not available yet. Please try again later." };
  const parsed = signInSchema.safeParse(fieldsFrom(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Email or password is not right." };
  const next = String(formData.get("next") || "/dashboard");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}

export async function signOutAction() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/?signedOut=1");
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
