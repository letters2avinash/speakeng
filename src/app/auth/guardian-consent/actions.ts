"use server";

import { createServiceSupabase } from "@/lib/supabase/server";
import { hashConsentToken } from "@/lib/safety/consent-token";

export type ConsentResult = { ok: true; name: string } | { ok: false; reason: "invalid" | "expired" | "done" };

/**
 * Confirms guardian consent. Runs only on an explicit POST from the confirmation page,
 * so email link scanners that pre-fetch GET requests cannot confirm consent.
 */
export async function confirmGuardianConsent(token: string): Promise<ConsentResult> {
  if (!token || token.length < 20 || token.length > 200) return { ok: false, reason: "invalid" };
  const admin = createServiceSupabase();
  const hash = hashConsentToken(token);
  const { data: row } = await admin
    .from("guardian_consents")
    .select("id, child_id, status, expires_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!row) return { ok: false, reason: "invalid" };
  if (row.status === "verified") return { ok: false, reason: "done" };
  if (row.status !== "pending" || new Date(row.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired" };

  const { data: child } = await admin.from("profiles").select("display_name").eq("id", row.child_id).maybeSingle();
  await admin.from("guardian_consents").update({ status: "verified", verified_at: new Date().toISOString() }).eq("id", row.id);
  await admin.from("profiles").update({ consent_status: "verified" }).eq("id", row.child_id);
  await admin.from("audit_log").insert({
    actor_id: row.child_id,
    action: "guardian_consent.verified",
    entity: "guardian_consents",
    entity_id: row.id,
    meta: {},
  });
  return { ok: true, name: child?.display_name ?? "" };
}
