import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config/site";

/** Public pages only. Learner and admin pages are excluded. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const pages = ["", "/learn", "/speak", "/leaderboard", "/live", "/community", "/pricing", "/legal/privacy", "/legal/terms", "/legal/refund", "/legal/grievance", "/legal/delete-account"];
  return pages.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.7 }));
}
