import { Compass, Footprints, Layers, Shirt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DAPPER_DEPARTMENTS } from "@/features/catalog/categories";
import type { DepartmentSlug } from "@/types/domain";

const DEPARTMENT_ICONS: Record<DepartmentSlug, typeof Shirt> = {
  menswear: Shirt,
  essentials: Layers,
  footwear: Footprints,
  "deal-discovery": Compass,
};

export function CategoryShowcase() {
  return (
    <section
      id="departments"
      aria-labelledby="departments-heading"
      className="space-y-6"
    >
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          Core Verticals
        </p>
        <h2
          id="departments-heading"
          className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          Built for men&apos;s style &amp; verified markdowns
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Dapper Drop organizes catalog ingestion, price verification, and affiliate
          attribution across four foundational verticals.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {DAPPER_DEPARTMENTS.map((department) => {
          const Icon = DEPARTMENT_ICONS[department.slug];
          return (
            <Card
              key={department.slug}
              className="flex h-full flex-col justify-between border border-border/70 bg-card/80 transition-colors hover:border-foreground/25"
            >
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground"
                    aria-hidden="true"
                  >
                    <Icon className="size-4" />
                  </span>
                  <Badge variant="secondary">{department.tagline}</Badge>
                </div>
                <div className="space-y-1">
                  <CardTitle>{department.name}</CardTitle>
                  <CardDescription>{department.description}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <ul
                  className="flex flex-wrap gap-1.5"
                  aria-label={`${department.name} focus areas`}
                >
                  {department.highlights.map((highlight) => (
                    <li key={highlight}>
                      <Badge variant="outline" className="font-normal">
                        {highlight}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
