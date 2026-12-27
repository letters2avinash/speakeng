import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { BRAND, siteUrl } from "@/lib/config/site";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocaleCode } from "@/lib/i18n/locales";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PwaRegistrar } from "@/components/pwa-registrar";
import { InstallPrompt } from "@/components/install-prompt";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: BRAND.name, template: `%s | ${BRAND.name}` },
  description: BRAND.tagline,
  applicationName: BRAND.name,
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "default" },
  icons: { icon: BRAND.logoPath, apple: BRAND.logoPath },
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: BRAND.themeColor,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const cookieLocale = jar.get(LOCALE_COOKIE)?.value;
  const locale = isLocaleCode(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  const rtl = false; // Urdu is shown LTR in the UI chrome for now; revisit with a design review.

  return (
    <html lang={locale} dir={rtl ? "rtl" : "ltr"}>
      <body className="min-h-dvh flex flex-col">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteHeader locale={locale} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <PwaRegistrar />
        <InstallPrompt />
      </body>
    </html>
  );
}
