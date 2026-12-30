import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BRAND, siteUrl } from "@/lib/config/site";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocaleCode } from "@/lib/i18n/locales";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PwaRegistrar } from "@/components/pwa-registrar";
import { InstallPrompt } from "@/components/install-prompt";
import { AndroidAppMode } from "@/components/android-app-mode";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: BRAND.name, template: `%s | ${BRAND.name}` },
  description: BRAND.tagline,
  applicationName: BRAND.name,
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/favicon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-180.png",
  },
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: BRAND.themeColor,
  width: "device-width",
  initialScale: 1,
  // The app is laid out for one screen width: no pinch-zoom, so nothing spills off the edge.
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Fixed locale so the shell can be cached. Language switching is reworked in the UI pass.
  const locale = DEFAULT_LOCALE;
  const rtl = false; // Urdu is shown LTR in the UI chrome for now; revisit with a design review.

  return (
    <html lang={locale} dir={rtl ? "rtl" : "ltr"} suppressHydrationWarning>
      <head>
        <AndroidAppMode />
      </head>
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
