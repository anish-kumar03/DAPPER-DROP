import { Star } from "lucide-react";
import { cn } from "cn";

interface RatingDisplayProps {
  rating: number | null;
  reviewCount?: number | null;
  isFixture?: boolean;
  className?: string;
}

export function RatingDisplay({
  rating,
  reviewCount,
  isFixture = true,
  className,
}: RatingDisplayProps) {
  if (rating === null) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>
        Verified rating pending live feed
      </span>
    );
  }

  return (
    <div
      className={cn("inline-flex flex-wrap items-center gap-1.5 text-xs", className)}
    >
      <span className="inline-flex items-center gap-1 rounded-md border border-[#8FC9F4]/60 bg-[#EAF5FF] px-1.5 py-0.5 font-semibold text-foreground">
        <Star className="size-3 fill-[#172B40] text-[#172B40]" aria-hidden="true" />
        <span>{rating.toFixed(1)}</span>
      </span>
      {typeof reviewCount === "number" ? (
        <span className="text-muted-foreground">({reviewCount})</span>
      ) : null}
      {isFixture ? (
        <span className="text-[11px] text-muted-foreground">• Sample fixture</span>
      ) : null}
    </div>
  );
}
