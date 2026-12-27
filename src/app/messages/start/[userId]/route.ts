import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/** Opens (or reuses) a DM with another learner and goes to the thread. RLS and open_dm() enforce the rules. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/auth/sign-in?next=/messages", request.url));
  const { data, error } = await supabase.rpc("open_dm", { p_other: userId });
  if (error || !data) return NextResponse.redirect(new URL("/messages?error=not-allowed", request.url));
  return NextResponse.redirect(new URL(`/messages/${data}`, request.url));
}
