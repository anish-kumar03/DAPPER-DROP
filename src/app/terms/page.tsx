import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Terms of Use",
  description:
    "Terms governing use of Dapper Drop product discovery, price tracking, affiliate outbound links, and editorial guides.",
  canonicalPath: "/terms",
});

export default function TermsPage() {
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Terms of Use" }];

  return (
    <div className="dd-container space-y-8 py-8">
      <Breadcrumb items={breadcrumbs} />

      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-white p-6 sm:p-10">
        <header className="space-y-3 border-b border-border pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <FileText className="size-3.5" aria-hidden="true" />
            Platform Rules
          </span>
          <h1 className="dd-text-page-heading text-foreground">Terms of Use</h1>
          <p className="text-sm text-muted-foreground">
            By accessing Dapper Drop (`https://dapperdrop.online`), you agree to the
            operational terms below.
          </p>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            1. Discovery Service Only (No Direct Sales or Checkout)
          </h2>
          <p>
            Dapper Drop provides product discovery, comparison, price-history
            visibility, and buying guides. We do not process payments, hold customer
            funds, fulfill deliveries, or process refunds on behalf of external
            retailers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            2. Accuracy of Live Retailer Pricing &amp; Stock
          </h2>
          <p>
            Displayed selling prices, MRPs, and stock indicators come from authorized
            marketplace APIs or verified manual curation and reflect the last observed
            timestamp. Because marketplace offers change frequently, verify final price,
            delivery terms, and stock on the partner retailer&apos;s checkout page
            before completing any purchase.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            3. Acceptable Use &amp; Automated Abuse Prevention
          </h2>
          <p>
            Automated scraping, credential stuffing, OTP flooding, or unauthorized
            exploitation of{" "}
            <code className="rounded bg-[#F7FAFD] px-1 py-0.5 text-xs">/go/</code>{" "}
            redirects or APIs is strictly prohibited.
          </p>
        </section>

        <footer className="border-t border-border pt-5 text-xs text-muted-foreground">
          Questions regarding these terms may be sent through{" "}
          <Link href="/contact" className="font-semibold text-[#172B40] underline">
            Contact &amp; Support
          </Link>
          .
        </footer>
      </article>
    </div>
  );
}
