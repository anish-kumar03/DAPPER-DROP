"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { AnalyticsProductItem } from "@/lib/analytics/events";
import { trackSelectItem } from "@/lib/analytics/tracker";

interface TrackedProductLinkProps {
  href: string;
  item: AnalyticsProductItem;
  listId: string;
  listName: string;
  className?: string;
  children: ReactNode;
}

export function TrackedProductLink({
  href,
  item,
  listId,
  listName,
  className,
  children,
}: TrackedProductLinkProps) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        trackSelectItem({
          listId,
          listName,
          item,
        });
      }}
    >
      {children}
    </Link>
  );
}
