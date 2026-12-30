import Link from "next/link";
import { BRAND, CONTACT, SOCIAL_LINKS, type SocialKey } from "@/lib/config/site";
import { BrandMark } from "./brand-mark";

const LEGAL = [
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/refund", label: "Refunds" },
  { href: "/legal/grievance", label: "Grievance officer" },
  { href: "/legal/delete-account", label: "Delete account" },
] as const;

/** A slim footer: brand and legal links on one row, contact and social links on the next. */
export function SiteFooter() {
  const socials = Object.keys(SOCIAL_LINKS) as SocialKey[];
  return (
    <footer className="mt-12 border-t border-ink-200 bg-ink-50 text-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2 font-semibold">
          <BrandMark />
          {BRAND.name}
          <span className="hidden font-normal text-ink-500 md:inline">· {BRAND.tagline}</span>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-4 gap-y-1 text-ink-700">
          {LEGAL.map((l) => (
            <Link key={l.href} href={l.href} className="hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 border-t border-ink-200 px-4 py-3 text-ink-700 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
        <a href={`tel:${CONTACT.phoneE164}`} className="hover:underline">{CONTACT.phoneDisplay}</a>
        <a href={`mailto:${CONTACT.email}`} className="hover:underline">{CONTACT.email}</a>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {socials.map((key) => (
            <li key={key}>
              <a href={SOCIAL_LINKS[key].href} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {SOCIAL_LINKS[key].label}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-500 md:ml-auto">
          © {new Date().getFullYear()} {BRAND.parentCompany}. {BRAND.footerLine}.
        </p>
      </div>
    </footer>
  );
}
