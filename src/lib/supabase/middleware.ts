import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigured, supabasePublic } from "@/lib/env";

/** Refreshes the Supabase session cookie on every request and returns the signed-in user id (if any). */
export async function refreshSession(request: NextRequest) {
  const response = NextResponse.next({ request });
  if (!supabaseConfigured()) return { response, userId: null as string | null };
  const { url, anonKey } = supabasePublic();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(toSet) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Reads the session from the cookie (no extra call to the login server on every request).
  // Each protected page still verifies the user when it loads data.
  const { data } = await supabase.auth.getSession();
  return { response, userId: data.session?.user?.id ?? null };
}
