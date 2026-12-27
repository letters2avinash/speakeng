"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabasePublic } from "@/lib/env";

export function createBrowserSupabase() {
  const { url, anonKey } = supabasePublic();
  return createBrowserClient(url, anonKey);
}
