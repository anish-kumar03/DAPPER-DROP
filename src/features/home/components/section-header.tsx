import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  headingId?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  fixtureTag?: boolean;
}

export function SectionHeader({
  eyebrow,
  title,
  headingId,
  subtitle,
  ctaLabel,
  ctaHref,
  fixtureTag = false,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {eyebrow ? (
            <p className="dd-text-caption font-semibold tracking-wider text-[#4E6075] uppercase">
              {eyebrow}
            </p>
          ) : null}
          {fixtureTag ? (
            <span className="rounded-full border border-border bg-[#EAF5FF] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#172B40] uppercase">
              Dev Fixture Preview
            </span>
          ) : null}
        </div>
        <h2 id={headingId} className="dd-text-section-heading text-foreground">
          {title}
        </h2>
        {subtitle ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>

      {ctaLabel && ctaHref ? (
        <Link
          href={ctaHref}
          className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-[#EAF5FF]"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
