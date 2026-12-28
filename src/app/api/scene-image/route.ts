import { NextRequest, NextResponse } from "next/server";
import { scenePhoto } from "@/lib/images/stock";

export const runtime = "nodejs";

/** GET /api/scene-image?text=... returns one stock photo for a scene, with its credit. */
export async function GET(req: NextRequest) {
  const text = (req.nextUrl.searchParams.get("text") ?? "").trim().slice(0, 200);
  if (text.length < 5) return NextResponse.json({ error: "BAD_TEXT" }, { status: 400 });
  const photo = await scenePhoto(text);
  if (!photo) return NextResponse.json({ error: "NO_PHOTO" }, { status: 404 });
  return NextResponse.json(photo, { headers: { "Cache-Control": "public, s-maxage=2592000" } });
}
