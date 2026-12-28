import { NextResponse, type NextRequest } from "next/server";
import { generateToday } from "@/lib/news/generate";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Daily job: builds today's news and editorials. Called by Vercel Cron with CRON_SECRET. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const counts = await generateToday();
  return NextResponse.json({ ok: true, ...counts });
}
