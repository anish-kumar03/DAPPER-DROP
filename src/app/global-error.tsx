"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/components/common/error-fallback";
import { captureClientExceptionSafely } from "@/lib/monitoring/sentry";
import "./globals.css";

interface ErrorWithDigest {
  digest?: string;
}

function getDigest(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error) {
    const candidate = (error as ErrorWithDigest).digest;
    return typeof candidate === "string" ? candidate : undefined;
  }
  return undefined;
}

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    const digest = getDigest(error);
    console.error("Global error boundary caught a root layout failure.", {
      digest,
    });
    captureClientExceptionSafely({ error, digest, surface: "client" });
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full items-center justify-center bg-background p-6 font-sans text-foreground">
        <title>Application Error | Dapper Drop</title>
        <ErrorFallback
          title="Application unavailable"
          description="A critical error occurred while rendering the application shell. Please try again."
          digest={getDigest(error)}
          onRetry={retry}
        />
      </body>
    </html>
  );
}
