import { Footprints, Shirt, Sparkles, Watch } from "lucide-react";
import { cn } from "cn";
import type { StorefrontDepartment } from "@/types/domain";

interface FixtureProductArtworkProps {
  department: StorefrontDepartment;
  subcategoryLabel: string;
  viewLabel?: string;
  className?: string;
}

const DEPARTMENT_STYLES: Record<
  StorefrontDepartment,
  { icon: typeof Shirt; accentBg: string }
> = {
  clothing: { icon: Shirt, accentBg: "from-[#EAF5FF] to-[#F7FAFD]" },
  shoes: { icon: Footprints, accentBg: "from-[#EAF5FF] to-[#FFFFFF]" },
  accessories: { icon: Watch, accentBg: "from-[#F7FAFD] to-[#EAF5FF]" },
  grooming: { icon: Sparkles, accentBg: "from-[#EAF5FF] to-[#F7FAFD]" },
};

/**
 * Architectural vector placeholder used strictly for Phase 02 development fixtures.
 * Keeps AI campaign artwork and non-live product cards clearly separated from
 * real marketplace product photography.
 */
export function FixtureProductArtwork({
  department,
  subcategoryLabel,
  viewLabel = "DEV FIXTURE",
  className,
}: FixtureProductArtworkProps) {
  const { icon: Icon, accentBg } = DEPARTMENT_STYLES[department];

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-border bg-gradient-to-br p-4 text-[#172B40]",
        accentBg,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: "radial-gradient(#8FC9F4 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      />

      <span className="relative z-10 mb-2 inline-flex size-14 items-center justify-center rounded-2xl border border-[#8FC9F4]/60 bg-white shadow-xs">
        <Icon className="size-7 text-[#172B40]" aria-hidden="true" />
      </span>

      <span className="relative z-10 rounded-full border border-border bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
        {subcategoryLabel}
      </span>

      <span className="relative z-10 mt-1.5 text-[10px] font-medium tracking-wider text-[#4E6075] uppercase">
        {viewLabel}
      </span>
    </div>
  );
}
