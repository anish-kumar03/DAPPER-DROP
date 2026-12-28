import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SponsoredBadge } from "@/components/monetization/sponsored-badge";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

interface CampaignBannerProps {
  eyebrow: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  isSponsored?: boolean;
  sponsorName?: string | null;
  sponsorshipDisclosure?: string | null;
  priority?: boolean;
  className?: string;
}

export function CampaignBanner({
  eyebrow,
  title,
  description,
  imageSrc,
  imageAlt,
  ctaLabel,
  ctaHref,
  secondaryCtaLabel,
  secondaryCtaHref,
  isSponsored = false,
  sponsorName = null,
  sponsorshipDisclosure = null,
  priority = false,
  className,
}: CampaignBannerProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card shadow-xs",
        className,
      )}
    >
      <div className="grid items-stretch lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-9 lg:col-span-6 lg:p-11">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex w-fit items-center rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
                {eyebrow}
              </span>
              <SponsoredBadge
                isSponsored={isSponsored}
                sponsorName={sponsorName}
                sponsorshipDisclosure={sponsorshipDisclosure}
              />
            </div>
            <h1 className="dd-text-display text-foreground">{title}</h1>
            <p className="dd-text-body max-w-xl text-muted-foreground">{description}</p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
              >
                <Link href={ctaHref}>
                  {ctaLabel}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              {secondaryCtaLabel && secondaryCtaHref ? (
                <Button asChild size="lg" variant="outline">
                  <Link href={secondaryCtaHref}>{secondaryCtaLabel}</Link>
                </Button>
              ) : null}
            </div>
            <p className="dd-text-caption text-muted-foreground">
              Editorial campaign artwork • Separate from live marketplace product photos
            </p>
          </div>
        </div>

        <div className="relative min-h-[220px] bg-[#EAF5FF] sm:min-h-[300px] lg:col-span-6 lg:min-h-[380px]">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            priority={priority}
            loading={priority ? "eager" : undefined}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
      </div>
    </div>
  );
}
