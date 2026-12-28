import "server-only";
import { unstable_cache } from "next/cache";

export type ScenePhoto = { url: string; credit: string; creditUrl: string; source: "unsplash" | "pexels" };

/**
 * One landscape photo for a scene description. Unsplash first, then Pexels.
 * Results are cached for 30 days, so each scene costs one search, ever.
 * Both services require a credit line and a link to the photo; the credit is returned with the URL.
 */
async function findPhoto(query: string): Promise<ScenePhoto | null> {
  const unsplash = process.env.UNSPLASH_ACCESS_KEY;
  if (unsplash) {
    const res = await fetch(`https://api.unsplash.com/search/photos?per_page=1&orientation=landscape&query=${encodeURIComponent(query)}`, {
      headers: { Authorization: `Client-ID ${unsplash}`, "Accept-Version": "v1" },
    });
    if (res.ok) {
      const j = (await res.json()) as { results?: Array<{ urls: { regular: string }; user: { name: string; links: { html: string } }; links: { html: string } }> };
      const r = j.results?.[0];
      if (r) return { url: r.urls.regular, credit: r.user.name, creditUrl: r.user.links.html, source: "unsplash" };
    }
  }
  const pexels = process.env.PEXELS_API_KEY;
  if (pexels) {
    const res = await fetch(`https://api.pexels.com/v1/search?per_page=1&orientation=landscape&query=${encodeURIComponent(query)}`, {
      headers: { Authorization: pexels },
    });
    if (res.ok) {
      const j = (await res.json()) as { photos?: Array<{ src: { large: string }; photographer: string; photographer_url: string }> };
      const p = j.photos?.[0];
      if (p) return { url: p.src.large, credit: p.photographer, creditUrl: p.photographer_url, source: "pexels" };
    }
  }
  return null;
}

export const scenePhoto = unstable_cache(findPhoto, ["scene-photo"], { revalidate: 60 * 60 * 24 * 30 });
