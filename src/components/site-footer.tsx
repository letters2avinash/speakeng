import Link from "next/link";
import { BRAND, CONTACT, SOCIAL_LINKS, type SocialKey } from "@/lib/config/site";
import { BrandMark } from "./brand-mark";

const LEGAL = [
  { href: "/legal/privacy", label: "Privacy policy" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/refund", label: "Refund policy" },
  { href: "/legal/grievance", label: "Grievance officer" },
] as const;

export function SiteFooter() {
  const socials = Object.keys(SOCIAL_LINKS) as SocialKey[];
  return (
    <footer className="mt-16 border-t border-ink-200 bg-ink-50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <BrandMark />
            {BRAND.name}
          </div>
          <p className="mt-3 text-sm text-ink-700">{BRAND.footerLine}</p>
          <p className="mt-2 text-sm text-ink-500">{BRAND.tagline}</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Contact</h2>
          <ul className="mt-3 space-y-1 text-sm text-ink-700">
            <li>
              <a href={`tel:${CONTACT.phoneE164}`} className="hover:underline">
                {CONTACT.phoneDisplay}
              </a>
            </li>
            <li>
              <a href={`mailto:${CONTACT.email}`} className="hover:underline">
                {CONTACT.email}
              </a>
            </li>
          </ul>
          <h2 className="mt-6 text-sm font-semibold">Follow us</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {socials.map((key) => (
              <li key={key}>
                <a
                  href={SOCIAL_LINKS[key].href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center rounded-lg border border-ink-200 bg-white px-3 text-sm hover:border-ink-500"
                >
                  {SOCIAL_LINKS[key].label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Legal</h2>
          <ul className="mt-3 space-y-1 text-sm text-ink-700">
            {LEGAL.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-200 px-4 py-4 text-center text-xs text-ink-500">
        © {new Date().getFullYear()} {BRAND.parentCompany}. {BRAND.footerLine}.
      </div>
    </footer>
  );
}
