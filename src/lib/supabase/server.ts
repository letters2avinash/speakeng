import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseJs } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabasePublic, supabaseServiceRole } from "@/lib/env";

/** Request-scoped client that acts as the signed-in user. RLS applies. */
export async function createServerSupabase() {
  const { url, anonKey } = supabasePublic();
  const jar = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return jar.getAll();
      },
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only. Middleware refreshes the session.
        }
      },
    },
  });
}

/**
 * Service-role client. Bypasses RLS. Use only for payments, webhooks, scoring,
 * guardian consent and admin jobs, after the caller has checked permissions.
 */
export function createServiceSupabase() {
  const { url, serviceKey } = supabaseServiceRole();
  return createSupabaseJs(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
