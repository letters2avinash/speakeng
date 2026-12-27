import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/config/site";

/**
 * Web App Manifest. Installable PWA. Icons use the placeholder logo until
 * the real PNG icons are added to /public/icons.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name}: Speak English`,
    short_name: BRAND.name,
    description: BRAND.tagline,
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: BRAND.backgroundColor,
    theme_color: BRAND.themeColor,
    lang: "en",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: BRAND.logoPath, sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
