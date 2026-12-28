import type { Metadata } from "next";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { CookieConsentPreferencesCard } from "@/components/analytics/consent-banner";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Cookie & Consent Preferences",
  description:
    "Inspect cookies and browser storage used by Dapper Drop and manage your Analytics and Advertising consent preferences.",
  canonicalPath: "/cookies",
});

export default function CookiesPage() {
  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "Cookie & Consent Preferences" },
  ];

  return (
    <div className="dd-container space-y-8 py-8">
      <Breadcrumb items={breadcrumbs} />

      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-white p-6 sm:p-10">
        <header className="space-y-3 border-b border-border pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <Cookie className="size-3.5" aria-hidden="true" />
            Consent Mode Controls
          </span>
          <h1 className="dd-text-page-heading text-foreground">
            Cookie &amp; Consent Information
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage how Dapper Drop handles analytics telemetry and optional advertising
            integrations in your browser. Changes take effect immediately.
          </p>
        </header>

        <CookieConsentPreferencesCard />

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">Storage Inventory</h2>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#F7FAFD] font-semibold text-foreground">
                <tr>
                  <th className="px-4 py-2.5">Key / Cookie</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="px-4 py-2.5 font-mono">dd_consent_v1</td>
                  <td className="px-4 py-2.5">Essential</td>
                  <td className="px-4 py-2.5">
                    Stores your opt-in / opt-out consent choice cleanly.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">sb-*-auth-token</td>
                  <td className="px-4 py-2.5">Essential</td>
                  <td className="px-4 py-2.5">
                    Supabase SSR session authentication cookie when signed in.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">
                    dapper-drop:visitor-token:v1
                  </td>
                  <td className="px-4 py-2.5">Analytics (Opt-In)</td>
                  <td className="px-4 py-2.5">
                    Random anonymous visitor token created only when Analytics consent
                    is granted; automatically cleared on opt-out.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">_ga / _ga_*</td>
                  <td className="px-4 py-2.5">Analytics (Opt-In)</td>
                  <td className="px-4 py-2.5">
                    Google Analytics 4 measurement tags loaded only when configured and
                    Analytics consent is granted.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">AdSense / Campaign Tags</td>
                  <td className="px-4 py-2.5">Advertising (Opt-In)</td>
                  <td className="px-4 py-2.5">
                    Optional AdSense placements (strictly excluded from auth, admin, and
                    account pages) loaded only when Admin-enabled and Advertising
                    consent is granted.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
          See also our{" "}
          <Link href="/privacy" className="font-semibold text-[#172B40] underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            href="/affiliate-disclosure"
            className="font-semibold text-[#172B40] underline"
          >
            Affiliate Disclosure
          </Link>
          .
        </footer>
      </article>
    </div>
  );
}
