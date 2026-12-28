import { Tag } from "lucide-react";
import { cn } from "cn";

interface DealBadgeProps {
  label: string;
  variant?: "sale" | "drop" | "subtle";
  className?: string;
}

export function DealBadge({ label, variant = "drop", className }: DealBadgeProps) {
  const styles =
    variant === "sale"
      ? "border-[#E65C5C]/35 bg-[#FDEEEE] text-[#B92D2D]"
      : variant === "drop"
        ? "border-[#8FC9F4]/60 bg-[#EAF5FF] text-[#172B40]"
        : "border-border bg-white text-[#4E6075]";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap",
        styles,
        className,
      )}
    >
      {variant === "sale" ? <Tag className="size-3" aria-hidden="true" /> : null}
      {label}
    </span>
  );
}
