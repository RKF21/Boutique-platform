import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import { SmoothScroll } from "@/components/providers/smooth-scroll";
import { SiteHeader } from "@/components/site-header";
import { SITE_DESCRIPTION, SITE_NAME, siteOrigin } from "@/lib/site";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const DEFAULT_TITLE = "Solenne — Boutique stays & lived experiences";

export const metadata: Metadata = {
  // Makes every relative URL in metadata (canonical, Open Graph image) absolute.
  metadataBase: new URL(siteOrigin()),
  applicationName: SITE_NAME,
  title: {
    default: DEFAULT_TITLE,
    template: "%s · Solenne",
  },
  description: SITE_DESCRIPTION,
  // Pages that set their own `openGraph` replace this object, so they repeat type and siteName.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0E0E0D",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-[color:var(--ink)] focus:px-5 focus:py-3 focus:text-sm focus:font-medium focus:text-[color:var(--surface)]"
        >
          Skip to content
        </a>
        <SmoothScroll>
          <SiteHeader />
          {/* One landmark for the whole site. Pages must not render their own <main>. */}
          <main id="main-content" tabIndex={-1} className="outline-none">
            {children}
          </main>
        </SmoothScroll>
      </body>
    </html>
  );
}