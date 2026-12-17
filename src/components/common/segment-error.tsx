"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/components/common/error-fallback";

interface ErrorWithDigest {
  digest?: string;
}

function extractDigest(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error) {
    const candidate = (error as ErrorWithDigest).digest;
    return typeof candidate === "string" ? candidate : undefined;
  }
  return undefined;
}

export function SegmentErrorView({
  error,
  retry,
  title = "Unable to load this section",
}: {
  error: unknown;
  retry: () => void;
  title?: string;
}) {
  useEffect(() => {
    console.error("Route segment boundary caught an error.", {
      digest: extractDigest(error),
    });
  }, [error]);

  return (
    <div className="dd-container flex min-h-[55vh] items-center justify-center py-14">
      <ErrorFallback title={title} digest={extractDigest(error)} onRetry={retry} />
    </div>
  );
}
