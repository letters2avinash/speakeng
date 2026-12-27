import "server-only";
import { requireRole, type CurrentProfile } from "@/lib/auth/session";
import { createServiceSupabase } from "@/lib/supabase/server";

export type Role = CurrentProfile["role"];

/** Admin panel areas and the roles allowed in each. Checked on every server action too. */
export const AREAS = {
  analytics: ["admin"],
  users: ["admin"],
  content: ["admin"],
  scoring: ["admin", "moderator"],
  live: ["admin"],
  money: ["admin"],
  guarantee: ["admin"],
  moderation: ["admin", "moderator"],
} as const satisfies Record<string, readonly Role[]>;

export async function requireArea(area: keyof typeof AREAS): Promise<CurrentProfile> {
  return requireRole([...AREAS[area]] as Role[], "/");
}

/** Writes to the audit log. Service role only. */
export async function audit(actorId: string, action: string, entity: string, entityId: string | null, meta: Record<string, unknown> = {}) {
  const admin = createServiceSupabase();
  await admin.from("audit_log").insert({ actor_id: actorId, action, entity, entity_id: entityId, meta });
}
