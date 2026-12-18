import { cn } from "cn";
import type { StockStatus } from "@/types/domain";

interface StockBadgeProps {
  status: StockStatus;
  className?: string;
}

const STOCK_CONFIG: Record<
  StockStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  in_stock: {
    label: "In Stock",
    dotClass: "bg-[#16865B]",
    badgeClass: "border-[#16865B]/25 bg-[#E8F6EF] text-[#116846]",
  },
  low_stock: {
    label: "Low Stock",
    dotClass: "bg-[#D97706]",
    badgeClass: "border-amber-500/30 bg-amber-50 text-amber-900",
  },
  out_of_stock: {
    label: "Out of Stock",
    dotClass: "bg-[#E65C5C]",
    badgeClass: "border-[#E65C5C]/30 bg-[#FDEEEE] text-[#B92D2D]",
  },
  unknown: {
    label: "Check Availability",
    dotClass: "bg-[#718096]",
    badgeClass: "border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]",
  },
};

export function StockBadge({ status, className }: StockBadgeProps) {
  const config = STOCK_CONFIG[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        config.badgeClass,
        className,
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", config.dotClass)}
        aria-hidden="true"
      />
      {config.label}
    </span>
  );
}
