import { cn } from "cn";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="inline-flex size-8 items-center justify-center rounded-lg border border-foreground/15 bg-foreground text-xs font-semibold tracking-wider text-background"
      >
        DD
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-sm font-semibold tracking-tight text-foreground">
          Dapper Drop
        </span>
        <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          dapperdrop.online
        </span>
      </span>
    </span>
  );
}
