import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { AnalyticsProvider } from "@/components/analytics/analytics-provider";
import { ToastProvider } from "@/components/common/toast-provider";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { JsonLd } from "@/components/seo/json-ld";
import { getPublicEnv } from "@/config/env.public";
import { siteConfig } from "@/config/site";
import { INDEX_FOLLOW_ROBOTS, resolveSiteOrigin } from "@/lib/seo/metadata";
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from "@/lib/seo/structured-data";
import { SavedDealsProvider } from "@/features/saved/saved-deals-context";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

function resolveMetadataBase(): URL {
  try {
    return new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL);
  } catch {
    return new URL(siteConfig.domain);
  }
}

function resolveGoogleVerificationToken(): string | undefined {
  try {
    return getPublicEnv().NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  } catch {
    return undefined;
  }
}

function resolveGa4MeasurementId(): string | undefined {
  try {
    return getPublicEnv().NEXT_PUBLIC_GA4_MEASUREMENT_ID;
  } catch {
    return undefined;
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  category: "shopping",
  keywords: [
    "men's fashion deals India",
    "men's oxford shirts",
    "everyday leather sneakers",
    "men's skincare & SPF",
    "menswear price tracker",
    "Dapper Drop",
  ],
  robots: INDEX_FOLLOW_ROBOTS,
  verification: {
    google: resolveGoogleVerificationToken(),
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
  },
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const siteOrigin = resolveSiteOrigin();
  const ga4MeasurementId = resolveGa4MeasurementId();
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <JsonLd
          data={[buildOrganizationJsonLd(siteOrigin), buildWebSiteJsonLd(siteOrigin)]}
        />
        <SavedDealsProvider>
          <ToastProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#8FC9F4] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#172B40]"
            >
              Skip to main content
            </a>
            <SiteHeader />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <SiteFooter />
            <MobileBottomNav />
            <Suspense fallback={null}>
              <AnalyticsProvider ga4MeasurementId={ga4MeasurementId} />
            </Suspense>
          </ToastProvider>
        </SavedDealsProvider>
      </body>
    </html>
  );
}
