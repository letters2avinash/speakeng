import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/server";
import { meetingRecordings } from "@/lib/live/zoom";

export const runtime = "nodejs";

/** Zoom webhook: validates the endpoint, and when a recording is ready, saves its files for approved learners. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  let body: { event?: string; payload?: { plainToken?: string; object?: { id?: number | string } } };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN ?? "";
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 });

  // Zoom's endpoint check: answer with an HMAC of the plain token.
  if (body.event === "endpoint.url_validation" && body.payload?.plainToken) {
    const encrypted = createHmac("sha256", secret).update(body.payload.plainToken).digest("hex");
    return NextResponse.json({ plainToken: body.payload.plainToken, encryptedToken: encrypted });
  }

  // Every other event must carry a valid signature from Zoom.
  const ts = req.headers.get("x-zm-request-timestamp") ?? "";
  const sig = req.headers.get("x-zm-signature") ?? "";
  const expected = "v0=" + createHmac("sha256", secret).update(`v0:${ts}:${raw}`).digest("hex");
  const ok = sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  if (body.event === "recording.completed" && body.payload?.object?.id) {
    const meetingId = String(body.payload.object.id);
    const admin = createServiceSupabase();
    const { data: z } = await admin.from("webinar_zoom").select("webinar_id").eq("meeting_id", meetingId).maybeSingle();
    if (z) {
      const rec = await meetingRecordings(meetingId);
      if (rec) {
        await admin.from("webinar_zoom").update({ recordings: rec.files, recording_share_url: rec.shareUrl }).eq("webinar_id", z.webinar_id);
      }
    }
  }
  return NextResponse.json({ ok: true });
}
