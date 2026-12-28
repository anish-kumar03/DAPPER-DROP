"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface NotificationItemView {
  id: string;
  channel: string;
  title: string;
  body: string;
  status: string;
  createdAt: string;
  readAt: string | null;
}

export function NotificationsPanel({
  items,
}: {
  items: readonly NotificationItemView[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  async function markOneRead(notificationId: string) {
    setPendingId(notificationId);
    try {
      await fetch("/api/account/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    try {
      await fetch("/api/account/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      router.refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  const unreadCount = items.filter((n) => n.status !== "READ").length;

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Notifications</h2>
          <p className="text-xs text-muted-foreground">
            Account security notices and deal alerts delivered to your inbox.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/account/privacy"
            className="inline-flex h-8 items-center rounded-md border border-border bg-[#F7FAFD] px-3 text-xs font-semibold text-foreground transition-colors hover:border-[#66B3ED] hover:bg-[#EAF5FF]"
          >
            Alert preferences &amp; opt-out
          </Link>
          {unreadCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={markingAll}
              onClick={() => void markAllRead()}
            >
              <CheckCheck className="size-4" aria-hidden="true" />
              <span>
                {markingAll ? "Marking..." : `Mark all read (${unreadCount})`}
              </span>
            </Button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-8 text-center">
          <Bell
            className="mx-auto mb-2 size-6 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-foreground">No notifications yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Price-drop alerts and security events for your account will appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const isRead = item.status === "READ";
            return (
              <li
                key={item.id}
                className={`rounded-xl border p-4 text-xs ${
                  isRead ? "border-border bg-white" : "border-[#8FC9F4] bg-[#EAF5FF]/50"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[#F7FAFD] px-2 py-0.5 text-[10px] font-bold text-[#2C6B9E]">
                      {item.channel}
                    </span>
                    <h3 className="mt-1.5 text-sm font-bold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-muted-foreground">{item.body}</p>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                  {!isRead ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pendingId === item.id}
                      onClick={() => void markOneRead(item.id)}
                    >
                      {pendingId === item.id ? "Updating..." : "Mark Read"}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
