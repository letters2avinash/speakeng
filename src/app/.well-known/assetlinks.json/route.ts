import { assetLinks } from "@/lib/android/config";

// Read the fingerprints from the environment on each request, so adding them needs no code change.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(assetLinks(), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
