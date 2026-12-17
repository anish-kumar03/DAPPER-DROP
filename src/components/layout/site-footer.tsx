import Link from "next/link";
import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/80 bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="space-y-1">
          <p className="font-medium text-foreground">{siteConfig.name}</p>
          <p className="text-xs text-muted-foreground">{siteConfig.tagline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span>Domain: dapperdrop.online</span>
          <span aria-hidden="true">•</span>
          <Link
            href="/api/health"
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            Health Endpoint
          </Link>
        </div>
      </div>
    </footer>
  );
}
