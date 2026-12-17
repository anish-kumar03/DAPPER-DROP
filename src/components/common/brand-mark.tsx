import { cn } from "cn";

interface BrandMarkProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

const MARK_SIZES = {
  sm: "size-7",
  md: "size-9",
  lg: "size-11",
} as const;

/**
 * Original geometric monogram emblem for Dapper Drop.
 */
export function BrandMark({ className, size = "md" }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", MARK_SIZES[size], className)}
    >
      <rect width="64" height="64" rx="16" fill="#172B40" />
      <path
        d="M17 18h14c9.389 0 16 6.268 16 14s-6.611 14-16 14H17V18Z"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M27 25h5.5c4.694 0 8.5 3.134 8.5 7s-3.806 7-8.5 7H27V25Z"
        fill="#8FC9F4"
      />
      <circle cx="48" cy="17" r="4.5" fill="#8FC9F4" />
    </svg>
  );
}

interface BrandLogoProps {
  variant?: "full" | "compact" | "wordmark";
  className?: string;
  showTagline?: boolean;
}

/**
 * Responsive text-based Dapper Drop logo lockup.
 */
export function BrandLogo({
  variant = "full",
  className,
  showTagline = true,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {variant !== "wordmark" ? (
        <BrandMark size={variant === "compact" ? "sm" : "md"} />
      ) : null}
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-extrabold tracking-tight text-foreground",
            variant === "compact" ? "text-sm" : "text-base sm:text-lg",
          )}
        >
          DAPPER <span className="text-[#2C6B9E]">DROP</span>
        </span>
        {showTagline && variant === "full" ? (
          <span className="mt-0.5 hidden text-[11px] font-medium tracking-wide text-muted-foreground sm:inline">
            Style Drops. Smarter Finds.
          </span>
        ) : null}
      </span>
    </span>
  );
}
