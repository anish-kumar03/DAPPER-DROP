"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorFallbackProps {
  title?: string;
  description?: string;
  digest?: string;
  onRetry?: () => void;
}

export function ErrorFallback({
  title = "Something went wrong",
  description = "An unexpected error prevented this view from loading cleanly. You can retry the request or return to the homepage.",
  digest,
  onRetry,
}: ErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-lg flex-col items-start gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8"
    >
      <div className="inline-flex size-10 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        {digest ? (
          <p className="font-mono text-xs text-muted-foreground">
            Reference ID: {digest}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {onRetry ? (
          <Button type="button" onClick={onRetry}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        ) : null}
        <Button variant="outline" asChild>
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </div>
  );
}
