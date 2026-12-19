import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Contact & Grievance Redressal",
  description:
    "Support, affiliate disclosure inquiries, data privacy assistance, and Grievance Officer contact channels for Dapper Drop.",
  canonicalPath: "/contact",
});

export default function ContactPage() {
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Contact & Support" }];

  return (
    <div className="dd-container space-y-8 py-8">
      <Breadcrumb items={breadcrumbs} />

      <div className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-white p-6 sm:p-10">
        <header className="space-y-3 border-b border-border pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <Mail className="size-3.5" aria-hidden="true" />
            Support &amp; Redressal
          </span>
          <h1 className="dd-text-page-heading text-foreground">
            Contact &amp; Grievance Information
          </h1>
          <p className="text-sm text-muted-foreground">
            Reach the Dapper Drop operations team for catalog corrections, affiliate
            partnerships, privacy questions, or statutory grievance complaints.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="space-y-2 rounded-xl border border-border bg-[#F7FAFD] p-5 text-xs">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Mail className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              General Support &amp; Deal Corrections
            </h2>
            <p className="text-muted-foreground">
              Email:{" "}
              <a
                href="mailto:support@dapperdrop.online"
                className="font-semibold text-[#172B40] underline"
              >
                support@dapperdrop.online
              </a>
            </p>
            <p className="text-muted-foreground">
              Use this desk for broken retailer redirects, expired offer alerts, or
              product specification updates.
            </p>
          </section>

          <section className="space-y-2 rounded-xl border border-border bg-[#F7FAFD] p-5 text-xs">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
              <MessageSquareWarning
                className="size-4 text-[#2C6B9E]"
                aria-hidden="true"
              />
              Grievance Officer (India Compliance)
            </h2>
            <p className="text-muted-foreground">
              Designated Email:{" "}
              <a
                href="mailto:grievance@dapperdrop.online"
                className="font-semibold text-[#172B40] underline"
              >
                grievance@dapperdrop.online
              </a>
            </p>
            <p className="text-muted-foreground">
              Handles statutory privacy requests, takedowns, sponsorship complaints, and
              escalated redressal notices.
            </p>
          </section>
        </div>

        <section className="space-y-2 rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 p-5 text-xs text-[#172B40]">
          <p className="inline-flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="size-4 text-[#16865B]" aria-hidden="true" />
            Self-Service Privacy &amp; Order Note
          </p>
          <p className="text-[#4E6075]">
            Because Dapper Drop redirects shoppers to third-party merchants via{" "}
            <code>/go/[offerId]</code>, shipping, returns, invoices, and payment
            disputes for purchased goods must be raised directly with the partner
            marketplace where checkout occurred. To manage alert opt-outs or account
            deletion directly, visit{" "}
            <Link
              href="/account/privacy"
              className="font-semibold text-[#172B40] underline"
            >
              Account Privacy Settings
            </Link>{" "}
            or{" "}
            <Link href="/cookies" className="font-semibold text-[#172B40] underline">
              Cookie Preferences
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
