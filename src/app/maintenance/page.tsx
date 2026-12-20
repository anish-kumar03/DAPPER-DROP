import type { Metadata } from "next";
import Link from "next/link";
import { Wrench } from "lucide-react";
import { NOINDEX_NOFOLLOW_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Scheduled Maintenance",
  description:
    "Dapper Drop is undergoing brief maintenance. Please check back shortly.",
  robots: NOINDEX_NOFOLLOW_ROBOTS,
};

export default function MaintenancePage() {
  return (
    <section
      aria-labelledby="maintenance-heading"
      className="dd-container flex min-h-[65vh] items-center justify-center py-16"
    >
      <div className="max-w-lg space-y-5 rounded-2xl border border-border bg-white p-8 text-center shadow-xs sm:p-10">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-[#EAF5FF] text-[#172B40]">
          <Wrench className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-2">
          <h1 id="maintenance-heading" className="dd-text-page-heading text-foreground">
            Back shortly
          </h1>
          <p className="dd-text-body text-muted-foreground">
            Dapper Drop is temporarily offline for scheduled maintenance and database
            updates. All saved accounts and price alerts remain safe.
          </p>
        </div>
        <p className="rounded-xl border border-border bg-[#F7FAFD] px-4 py-3 text-xs text-muted-foreground">
          Need urgent assistance? Reach out to{" "}
          <a
            href="mailto:support@dapperdrop.online"
            className="font-semibold text-[#172B40] underline"
          >
            support@dapperdrop.online
          </a>
          .
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#8FC9F4] px-5 text-sm font-semibold text-[#172B40] transition-colors hover:bg-[#66B3ED]"
          >
            Check Again
          </Link>
        </div>
      </div>
    </section>
  );
}
