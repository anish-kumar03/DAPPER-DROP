import type { Metadata } from "next";
import Link from "next/link";
import { Info, ShieldCheck } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Affiliate Disclosure",
  description:
    "Learn how Dapper Drop earns affiliate commissions through approved marketplace partner links at zero extra cost to shoppers.",
  canonicalPath: "/affiliate-disclosure",
});

export default function AffiliateDisclosurePage() {
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Affiliate Disclosure" }];

  return (
    <div className="dd-container space-y-8 py-8">
      <Breadcrumb items={breadcrumbs} />

      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-white p-6 sm:p-10">
        <header className="space-y-3 border-b border-border pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <Info className="size-3.5" aria-hidden="true" />
            Transparency &amp; Attribution Standard
          </span>
          <h1 className="dd-text-page-heading text-foreground">Affiliate Disclosure</h1>
          <p className="text-sm text-muted-foreground">
            Dapper Drop (`https://dapperdrop.online`) is a men&apos;s fashion,
            essentials, footwear, grooming, and deal discovery platform — not an online
            checkout store or merchant of record.
          </p>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            1. Approved Affiliate Relationships
          </h2>
          <p>
            When you click an outbound offer button (such as &ldquo;Buy on
            Flipkart&rdquo;), you are securely redirected through{" "}
            <code className="rounded bg-[#F7FAFD] px-1.5 py-0.5 text-xs">
              /go/[offerId]
            </code>{" "}
            to an approved third-party partner marketplace. If you complete an eligible
            purchase on the retailer&apos;s site, Dapper Drop may earn a qualifying
            affiliate commission at no additional cost to you.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            2. Separation Between Editorial Recommendations &amp; Sponsorships
          </h2>
          <p>
            Independent buying guides, price comparisons, and discount alerts are
            ordered by actual observed markdowns, verified price history, and fit
            specifications. Any paid brand banner, sponsored collection, or editorial
            partnership is explicitly labelled with a visible <strong>Sponsored</strong>{" "}
            badge and partner disclosure notice.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-base font-bold text-foreground">
            3. Pricing, Availability &amp; Checkout Independence
          </h2>
          <p>
            Final pricing, stock availability, shipping charges, returns, warranties,
            and payment processing are governed solely by the external retailer at
            checkout. Dapper Drop does not mark stale or unverified API responses as in
            stock and never invents estimated discounts.
          </p>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#16865B]">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Verified outbound redirects enforce strict retailer domain allowlists.
          </span>
          <Link href="/contact" className="font-semibold text-[#172B40] underline">
            Support &amp; Disclosure Questions
          </Link>
        </footer>
      </article>
    </div>
  );
}
