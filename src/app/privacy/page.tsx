import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Privacy Policy",
  description:
    "How Dapper Drop handles passwordless account data, consent-gated Google Analytics 4 telemetry, saved deals, and deletion requests.",
  canonicalPath: "/privacy",
});

export default function PrivacyPolicyPage() {
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Privacy Policy" }];

  return (
    <div className="dd-container space-y-8 py-8">
      <Breadcrumb items={breadcrumbs} />

      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-white p-6 sm:p-10">
        <header className="space-y-3 border-b border-border pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <Lock className="size-3.5" aria-hidden="true" />
            Privacy &amp; Data Minimization
          </span>
          <h1 className="dd-text-page-heading text-foreground">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">
            Dapper Drop (`https://dapperdrop.online`) collects only the minimum
            information required to operate passwordless authentication, user-requested
            deal alerts, and consent-gated site analytics.
          </p>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            1. Account &amp; Authentication Information
          </h2>
          <p>
            When you register or sign in using passwordless Email OTP or Indian{" "}
            <code className="rounded bg-[#F7FAFD] px-1 py-0.5 text-xs">+91</code> SMS
            OTP, Supabase Auth stores your verified identifier so you can synchronize
            Saved Deals, Recently Viewed history, and alert preferences across sessions.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            2. Consent-Gated Analytics &amp; Advertising
          </h2>
          <p>
            Optional Google Analytics 4 (`page_view`, catalog interactions, searches,
            outbound affiliate clicks) and optional Google AdSense advertising scripts
            remain <strong>denied and unloaded by default</strong> until you opt in via
            our{" "}
            <Link href="/cookies" className="font-semibold text-[#172B40] underline">
              Cookie &amp; Consent Preferences
            </Link>{" "}
            center. We never transmit email addresses, phone numbers, OTP codes, or
            passwords in analytics payloads.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            3. Outbound Affiliate Redirection
          </h2>
          <p>
            Visiting{" "}
            <code className="rounded bg-[#F7FAFD] px-1 py-0.5 text-xs">
              /go/[offerId]
            </code>{" "}
            logs non-PII offer, marketplace, category, and optional UTM campaign metrics
            to measure marketplace interest. Once redirected, your browsing and checkout
            are governed by the destination retailer&apos;s privacy policy.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            4. Your Controls &amp; Account Deletion
          </h2>
          <p>
            Signed-in users can opt out of deal alert emails/SMS at any time in{" "}
            <Link
              href="/account/privacy"
              className="font-semibold text-[#172B40] underline"
            >
              Account Privacy Settings
            </Link>{" "}
            or submit a formal account deletion request directly from their dashboard or
            by writing to our Grievance Officer listed on{" "}
            <Link href="/contact" className="font-semibold text-[#172B40] underline">
              Contact &amp; Support
            </Link>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
