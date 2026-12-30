/**
 * Single source of truth for brand, contact and social settings.
 * Change values here (or via env) only. Nothing else hard-codes them.
 */

export const BRAND = {
  name: "SpeakEng",
  parentCompany: "Preptician Edutech LLP",
  tagline: "Speak English with confidence.",
  footerLine: "SpeakEng is a product of Preptician Edutech LLP",
  logoPath: "/brand/logo.png", // SpeakEng logo (supplied by the owner)
  themeColor: "#4F46E5",
  backgroundColor: "#0B1020",
} as const;

export const CONTACT = {
  phoneDisplay: "+91 75959 77955",
  phoneE164: "+917595977955",
  whatsappE164: "917595977955", // WhatsApp Business uses digits only in wa.me links
  email: "avinash@preptician.pro",
  grievanceEmail: "avinash@preptician.pro",
} as const;

/**
 * Placeholder social URLs. Replace the values here when the real pages exist.
 * Each entry is rendered as a button in the footer and on the contact page.
 */
export const SOCIAL_LINKS = {
  facebook: { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61598431193337" },
  instagram: { label: "Instagram", href: "https://www.instagram.com/preptician" },
  linkedin: { label: "LinkedIn", href: "https://www.linkedin.com/showcase/speakeng-fun/" },
  whatsapp: {
    label: "WhatsApp",
    href: `https://wa.me/${CONTACT.whatsappE164}`,
  },
} as const;

export type SocialKey = keyof typeof SOCIAL_LINKS;

/**
 * Base URL. Read from env so the domain (speakeng.fun) can be connected later
 * without a code change. Falls back to the Vercel URL, then localhost.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const GST_RATE_PERCENT = 18;
export const CURRENCY = "INR";
