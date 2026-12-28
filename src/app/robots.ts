import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config/site";

/** Lets search and AI crawlers read public pages. Private areas stay out. */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  const privateAreas = ["/admin", "/account", "/dashboard", "/messages", "/api/", "/checkout", "/invoices", "/onboarding", "/auth/"];
  const bots = ["*", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Bingbot", "Googlebot"];
  return {
    rules: bots.map((userAgent) => ({ userAgent, allow: "/", disallow: privateAreas })),
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
