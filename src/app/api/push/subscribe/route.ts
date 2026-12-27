import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";

const schema = z.object({
  endpoint: z.url().max(600),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});

/** Saves a Web Push subscription for the signed-in learner. Opt-in only: the browser asks first. */
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { error } = await supabase.from("push_subscriptions").upsert(
    { user_id: auth.user.id, endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth_key: parsed.data.keys.auth },
    { onConflict: "endpoint" },
  );
  if (error) return NextResponse.json({ error: "could not save" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
