"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";

interface SignOutButtonProps {
  variant?: "outline" | "default";
  className?: string;
}

export function SignOutButton({ variant = "outline", className }: SignOutButtonProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      showToast({
        title: "Signed out",
        description: "Your Dapper Drop session has been closed.",
        tone: "info",
      });
      router.push("/login?signedOut=1");
      router.refresh();
    } catch {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      disabled={pending}
      onClick={() => void handleSignOut()}
      className={className}
    >
      <LogOut className="size-4" aria-hidden="true" />
      <span>{pending ? "Signing out..." : "Sign Out"}</span>
    </Button>
  );
}
