import Link from "next/link";
import { ArrowRight, Footprints, Shirt, Sparkles, Watch } from "lucide-react";
import type { StorefrontDepartment } from "@/types/domain";
import { cn } from "cn";

interface CategoryTileProps {
  title: string;
  subtitle: string;
  href: string;
  department: StorefrontDepartment;
  countLabel?: string;
  className?: string;
}

const ICONS: Record<StorefrontDepartment, typeof Shirt> = {
  clothing: Shirt,
  shoes: Footprints,
  accessories: Watch,
  grooming: Sparkles,
};

export function CategoryTile({
  title,
  subtitle,
  href,
  department,
  countLabel,
  className,
}: CategoryTileProps) {
  const Icon = ICONS[department];

  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 transition-all hover:border-[#66B3ED] hover:bg-[#EAF5FF]/40",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-xl border border-[#8FC9F4]/60 bg-[#EAF5FF] text-[#172B40]">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        {countLabel ? (
          <span className="rounded-full border border-border bg-white px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {countLabel}
          </span>
        ) : null}
      </div>

      <div className="space-y-1">
        <h3 className="flex items-center justify-between text-base font-bold text-foreground">
          <span>{title}</span>
          <ArrowRight
            className="size-4 text-[#4E6075] transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
      </div>
    </Link>
  );
}
