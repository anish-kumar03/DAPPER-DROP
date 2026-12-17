import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, LockKeyhole, ServerCog, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { siteConfig } from "@/config/site";
import { CategoryShowcase } from "@/features/catalog/components/category-showcase";
import { getIntegrationCapabilities } from "@/services/health.service";

const ARCHITECTURE_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Strict Type & Schema Boundaries",
    description:
      "TypeScript strict mode combined with Zod boundary validation across environment variables, route handlers, and partner feeds.",
  },
  {
    icon: LockKeyhole,
    title: "Server-Only Secret Isolation",
    description:
      "Privileged Supabase, affiliate, SMTP, SMS, and cron credentials remain strictly server-bound and never enter client bundles.",
  },
  {
    icon: ServerCog,
    title: "Official Partner Integrations",
    description:
      "Extensible provider adapters built exclusively for authorized affiliate APIs and structured feeds with zero unapproved scraping.",
  },
] as const;

async function RuntimeReadinessPanel() {
  await connection();
  const capabilities = getIntegrationCapabilities();

  const items = [
    { label: "Supabase Auth & DB", ready: capabilities.supabaseConfigured },
    {
      label: "Flipkart Affiliate API",
      ready: capabilities.flipkartAffiliateConfigured,
    },
    { label: "Transactional SMTP", ready: capabilities.smtpConfigured },
    { label: "SMS Alerts Provider", ready: capabilities.smsConfigured },
    { label: "GA4 Measurement", ready: capabilities.analyticsConfigured },
    { label: "Cron Secret Guard", ready: capabilities.cronSecretConfigured },
  ] as const;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between rounded-lg border border-border/70 bg-background px-4 py-3 text-sm"
        >
          <span className="font-medium text-foreground">{item.label}</span>
          <Badge variant={item.ready ? "default" : "outline"}>
            {item.ready ? "Configured" : "Pending env"}
          </Badge>
        </div>
      ))}
    </div>
  );
}

function RuntimeReadinessFallback() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="h-12 animate-pulse rounded-lg border border-border/60 bg-muted/40"
        />
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <section className="space-y-6 border-b border-border/80 pb-12">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{siteConfig.phase}</Badge>
          <Badge variant="outline">Next.js App Router • TypeScript Strict</Badge>
        </div>

        <div className="space-y-4">
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
            Curated men&apos;s fashion, wardrobe essentials, footwear &amp; verified
            deal discovery.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Dapper Drop is engineered on a modular, security-first full-stack
            foundation. Live catalog feeds and deal streams activate in subsequent
            phases as authorized partner integrations and database schemas come online.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button asChild size="lg">
            <Link href="#departments">
              Explore Core Verticals
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/api/health">Inspect Health Status</Link>
          </Button>
        </div>
      </section>

      <CategoryShowcase />

      <section
        id="architecture"
        aria-labelledby="architecture-heading"
        className="space-y-6"
      >
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            Engineering Foundation
          </p>
          <h2
            id="architecture-heading"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Modular architecture &amp; runtime readiness
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Every integration reports honest runtime readiness without fabricated
            catalog listings or dummy metrics.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {ARCHITECTURE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title} className="border border-border/70 bg-card/80">
                <CardHeader className="space-y-2">
                  <span
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground"
                    aria-hidden="true"
                  >
                    <Icon className="size-4" />
                  </span>
                  <CardTitle>{pillar.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{pillar.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border border-border/70 bg-card/60">
          <CardHeader>
            <CardTitle>Runtime Integration Readiness</CardTitle>
            <CardDescription>
              Live boolean capability checks evaluated on the server from validated
              environment configuration.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<RuntimeReadinessFallback />}>
              <RuntimeReadinessPanel />
            </Suspense>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
