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
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    dir: "ltr",
    categories: ["education"],
    shortcuts: [
      { name: "Speaking lab", short_name: "Speak", url: "/speak", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Reading", short_name: "Read", url: "/reading", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Fill in the blanks", short_name: "Blanks", url: "/fill", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
    screenshots: [
      { src: "/screenshots/home-mobile.png", sizes: "390x844", type: "image/png", form_factor: "narrow", label: "SpeakEng home on a phone" },
      { src: "/screenshots/home-wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "SpeakEng home on a computer" },
    ],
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
