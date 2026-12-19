"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "cn";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: "left" | "right" | "bottom";
  children: ReactNode;
  className?: string;
}

const SIDE_CLASSES: Record<NonNullable<DrawerProps["side"]>, string> = {
  left: "inset-y-0 left-0 h-full w-[min(88vw,380px)] border-r",
  right: "inset-y-0 right-0 h-full w-[min(88vw,380px)] border-l",
  bottom: "inset-x-0 bottom-0 max-h-[85vh] w-full rounded-t-2xl border-t",
};

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  side = "left",
  children,
  className,
}: DrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#172B40]/45 backdrop-blur-xs" />
        <Dialog.Content
          className={cn(
            "fixed z-50 flex flex-col border-border bg-card text-card-foreground shadow-2xl focus:outline-none",
            SIDE_CLASSES[side],
            className,
          )}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="space-y-0.5">
              <Dialog.Title className="text-base font-semibold text-foreground">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="text-xs text-muted-foreground">
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close
              aria-label="Close drawer"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
