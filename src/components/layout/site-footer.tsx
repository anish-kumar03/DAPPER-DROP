import Link from "next/link";
import { BrandLogo } from "@/components/common/brand-mark";
import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-white pb-20 md:pb-0">
      <div className="dd-container py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Link href="/" aria-label="Dapper Drop homepage">
              <BrandLogo variant="full" />
            </Link>
            <p className="dd-text-body max-w-sm text-muted-foreground">
              Curated men&apos;s fashion, everyday wardrobe essentials, footwear, and
              grooming discovery built for transparent price tracking.
            </p>
            <div className="rounded-xl border border-border bg-[#F7FAFD] p-3 text-xs text-muted-foreground">
              {siteConfig.fixtureBannerNotice}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-xs font-bold tracking-wider text-foreground uppercase">
              Departments
            </h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/men/clothing" className="hover:text-foreground">
                  Clothing
                </Link>
              </li>
              <li>
                <Link href="/men/shoes" className="hover:text-foreground">
                  Shoes
                </Link>
              </li>
              <li>
                <Link href="/men/accessories" className="hover:text-foreground">
                  Accessories
                </Link>
              </li>
              <li>
                <Link href="/men/grooming" className="hover:text-foreground">
                  Grooming
                </Link>
              </li>
              <li>
                <Link href="/men" className="hover:text-foreground">
                  Men&apos;s Hub
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-xs font-bold tracking-wider text-foreground uppercase">
              Discovery &amp; Tools
            </h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/deals" className="hover:text-foreground">
                  Today&apos;s Deals
                </Link>
              </li>
              <li>
                <Link href="/deals/under-999" className="hover:text-foreground">
                  Under ₹999 Deals
                </Link>
              </li>
              <li>
                <Link href="/brands" className="hover:text-foreground">
                  Featured Brands
                </Link>
              </li>
              <li>
                <Link href="/guides" className="hover:text-foreground">
                  Buying Guides
                </Link>
              </li>
              <li>
                <Link href="/search" className="hover:text-foreground">
                  Search Catalog
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-foreground">
                  Compare Products
                </Link>
              </li>
              <li>
                <Link href="/history" className="hover:text-foreground">
                  Price History
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-xs font-bold tracking-wider text-foreground uppercase">
              Account &amp; Platform
            </h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/saved" className="hover:text-foreground">
                  Saved Deals
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-foreground">
                  Account Overview
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-foreground">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-foreground">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/affiliate-disclosure" className="hover:text-foreground">
                  Affiliate Disclosure
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-foreground">
                  Contact &amp; Grievance
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Dapper Drop • https://dapperdrop.online</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground hover:underline">
              Terms of Use
            </Link>
            <Link href="/cookies" className="hover:text-foreground hover:underline">
              Cookie Preferences
            </Link>
            <Link
              href="/affiliate-disclosure"
              className="hover:text-foreground hover:underline"
            >
              Affiliate Disclosure
            </Link>
            <Link href="/contact" className="hover:text-foreground hover:underline">
              Contact
            </Link>
            <Link href="/api/health" className="hover:text-foreground hover:underline">
              Health
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
