"use client";

import { SegmentErrorView } from "@/components/common/segment-error";

export default function DepartmentError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <SegmentErrorView error={error} retry={retry} />;
}
