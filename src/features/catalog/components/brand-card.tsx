import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { DiscoveryBrandSummary } from "@/repositories/discovery.repository";
import type { BrandFixture } from "@/types/domain";

export type StorefrontBrandModel = DiscoveryBrandSummary | BrandFixture;

function normalizeBrand(brand: StorefrontBrandModel): DiscoveryBrandSummary {
  if ("id" in brand) {
    return brand;
  }
  return {
    id: brand.slug,
    slug: brand.slug,
    name: brand.name,
    description: brand.specialty,
    websiteUrl: null,
    logoUrl: null,
    isFeatured: true,
    publishedProductCount: brand.activeFixtureCount,
  };
}

interface BrandCardProps {
  brand: StorefrontBrandModel;
}

export function BrandCard({ brand }: BrandCardProps) {
  const item = normalizeBrand(brand);

  return (
    <Link
      href={`/search?brand=${encodeURIComponent(item.slug)}`}
      className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#8FC9F4] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex size-9 items-center justify-center rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF] text-xs font-bold text-[#172B40]">
            {item.name.slice(0, 2).toUpperCase()}
          </span>
          <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {item.publishedProductCount}{" "}
            {item.publishedProductCount === 1 ? "drop" : "drops"}
          </span>
        </div>

        <h3 className="text-base font-semibold text-foreground transition-colors group-hover:text-[#172B40]">
          {item.name}
        </h3>

        {item.description ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs font-medium text-[#172B40]">
        <span>Browse {item.name}</span>
        <ArrowRight
          className="size-3.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
