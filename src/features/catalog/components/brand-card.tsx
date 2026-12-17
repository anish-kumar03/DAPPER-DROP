import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { BrandFixture } from "@/types/domain";

interface BrandCardProps {
  brand: BrandFixture;
}

export function BrandCard({ brand }: BrandCardProps) {
  const initials = brand.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <Link
      href={`/search?brand=${encodeURIComponent(brand.slug)}`}
      className="group flex h-full flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 transition-all hover:border-[#66B3ED] hover:shadow-sm"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#172B40] text-sm font-bold text-[#8FC9F4]">
            {initials}
          </span>
          <Badge variant="outline" className="text-[11px] capitalize">
            {brand.department}
          </Badge>
        </div>

        <div>
          <h3 className="flex items-center gap-1 text-base font-bold text-foreground group-hover:text-[#2C6B9E]">
            <span>{brand.name}</span>
            <ArrowUpRight
              className="size-4 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">{brand.specialty}</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
        <span>{brand.originLabel}</span>
        <span className="font-semibold text-foreground">
          {brand.activeFixtureCount} fixtures
        </span>
      </div>
    </Link>
  );
}
