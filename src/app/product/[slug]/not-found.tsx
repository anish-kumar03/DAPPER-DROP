import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ProductNotFoundPage() {
  return (
    <div className="dd-container flex min-h-[60vh] max-w-2xl flex-col items-start justify-center gap-4 py-16">
      <p className="font-mono text-xs font-semibold tracking-widest text-muted-foreground uppercase">
        404 • Product Unavailable
      </p>
      <h1 className="dd-text-page-heading text-foreground">Product Unavailable</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        This product listing does not exist, has expired, or is not currently published
        on Dapper Drop. Explore active partner deals or search our catalog instead.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button asChild>
          <Link href="/deals">Browse Active Deals</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/search">Search Catalog</Link>
        </Button>
      </div>
    </div>
  );
}
