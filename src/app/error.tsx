"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/components/common/error-fallback";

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

export default function RootSegmentError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Segment error boundary caught an unhandled error.", {
      digest: getDigest(error),
    });
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-6xl items-center justify-center px-4 py-16 sm:px-6">
      <ErrorFallback digest={getDigest(error)} onRetry={retry} />
    </div>
  );
}
