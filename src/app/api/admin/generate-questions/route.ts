import { NextResponse, type NextRequest } from "next/server";
import { generateBatch, WORD_RANGE } from "@/lib/speech/question-gen";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Admin only: POST { slug } with the GEN_SECRET bearer token. Adds one checked batch of questions. */
export async function POST(req: NextRequest) {
  const secret = process.env.GEN_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { slug?: string; count?: number };
  if (!body.slug || !WORD_RANGE[body.slug]) return NextResponse.json({ error: "BAD_SLUG" }, { status: 400 });
  const count = Math.min(40, Math.max(5, Number(body.count) || 30));
  try {
    return NextResponse.json({ ok: true, ...(await generateBatch(body.slug, count)) });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "failed" }, { status: 500 });
  }
}
