"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, ChevronDown, LogOut, Sparkles, User } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { BrandLogo } from "@/components/common/brand-mark";
import { SearchBar } from "@/components/common/search-bar";
import { DesktopMegaMenu } from "@/components/layout/mega-menu";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { ACCOUNT_MENU_LINKS, FEATURED_COLLECTION_LINKS } from "@/config/navigation";
import { useSavedDeals } from "@/features/saved/saved-deals-context";

interface ClientSessionSummary {
  authenticated: boolean;
  user: {
    userId: string;
    fullName: string | null;
    emailMasked: string | null;
    phoneMasked: string | null;
    highestRole: string;
    isAdmin: boolean;
  } | null;
}

export function SiteHeader() {
  const router = useRouter();
  const { savedIds, hydrated } = useSavedDeals();
  const [session, setSession] = useState<ClientSessionSummary>({
    authenticated: false,
    user: null,
  });

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        if (typeof fetch !== "function") return;
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        if (!response.ok || !active) return;
        const data = (await response.json()) as ClientSessionSummary;
        if (active && typeof data?.authenticated === "boolean") {
          setSession(data);
        }
      } catch {
        // Ignore network/unit-test environment fetches safely
      }
    }
    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setSession({ authenticated: false, user: null });
      router.push("/login?signedOut=1");
      router.refresh();
    } catch {
      // Fall back to hard navigation if needed
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur-md">
      {/* Top Utility Strip */}
      <div className="border-b border-border/80 bg-[#EAF5FF]/85">
        <div className="dd-container flex h-8 items-center justify-between gap-4 text-[11px] font-medium text-[#172B40]">
          <p className="truncate">
            Dapper Drop • Style Drops. Smarter Finds.{" "}
            <span className="hidden text-[#4E6075] sm:inline">
              Men&apos;s Fashion &amp; Verified Deal Discovery
            </span>
          </p>
          <div className="hidden items-center gap-4 sm:flex">
            <Link href="/guides" className="hover:underline">
              Buying Guides
            </Link>
            <Link href="/compare" className="hover:underline">
              Compare
            </Link>
            <Link href="/history" className="hover:underline">
              Price History
            </Link>
            <Link href="/brands" className="hover:underline">
              Brands
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="dd-container flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MobileNavDrawer />
          <Link
            href="/"
            aria-label="Dapper Drop home"
            className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="full" />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="compact" showTagline={false} />
            </span>
          </Link>
        </div>

        <DesktopMegaMenu />

        <div className="hidden max-w-sm flex-1 xl:block">
          <SearchBar compact />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Featured Collections Dropdown */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="hidden items-center gap-1 rounded-lg border border-border bg-[#F7FAFD] px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-[#EAF5FF] md:inline-flex"
              >
                <Sparkles className="size-3.5 text-[#172B40]" aria-hidden="true" />
                <span>Featured</span>
                <ChevronDown className="size-3" aria-hidden="true" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 w-56 rounded-xl border border-border bg-white p-1.5 shadow-lg"
              >
                {FEATURED_COLLECTION_LINKS.map((item) => (
                  <DropdownMenu.Item key={item.href} asChild>
                    <Link
                      href={item.href}
                      className="block rounded-lg px-3 py-2 text-xs font-medium text-foreground outline-none hover:bg-[#EAF5FF] focus:bg-[#EAF5FF]"
                    >
                      {item.label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Saved Deals */}
          <Link
            href="/saved"
            aria-label={`Saved deals (${hydrated ? savedIds.length : 0})`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-[#EAF5FF]"
          >
            <Bookmark className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Saved</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#8FC9F4] px-1.5 py-0.5 text-[11px] font-bold text-[#172B40]">
              {hydrated ? savedIds.length : 0}
            </span>
          </Link>

          {/* Account Menu */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#8FC9F4] px-2.5 text-xs font-semibold text-[#172B40] transition-colors hover:bg-[#66B3ED]"
              >
                <User className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {session.authenticated && session.user?.fullName
                    ? session.user.fullName.split(" ")[0]
                    : "Account"}
                </span>
                <ChevronDown className="hidden size-3 sm:inline" aria-hidden="true" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 w-60 rounded-xl border border-border bg-white p-1.5 shadow-lg"
              >
                {session.authenticated && session.user ? (
                  <div className="mb-1 border-b border-border px-3 py-2">
                    <p className="truncate text-xs font-bold text-foreground">
                      {session.user.fullName ?? "Dapper Drop Member"}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {session.user.emailMasked ??
                        session.user.phoneMasked ??
                        "Verified account"}
                    </p>
                  </div>
                ) : null}
                {ACCOUNT_MENU_LINKS.filter((item) => {
                  if (
                    session.authenticated &&
                    (item.href === "/login" || item.href === "/register")
                  ) {
                    return false;
                  }
                  if (item.href === "/admin" && !session.user?.isAdmin) {
                    return false;
                  }
                  return true;
                }).map((item) => (
                  <DropdownMenu.Item key={item.href} asChild>
                    <Link
                      href={item.href}
                      className="block rounded-lg px-3 py-2 text-xs font-medium text-foreground outline-none hover:bg-[#EAF5FF] focus:bg-[#EAF5FF]"
                    >
                      {item.label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
                {session.authenticated ? (
                  <DropdownMenu.Item asChild>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border px-3 py-2 text-left text-xs font-semibold text-[#B92D2D] outline-none hover:bg-[#FDEEEE] focus:bg-[#FDEEEE]"
                    >
                      <LogOut className="size-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </DropdownMenu.Item>
                ) : null}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>

      {/* Tablet & Mobile Persistent Search Row */}
      <div className="border-t border-border/70 bg-white py-2 xl:hidden">
        <div className="dd-container">
          <SearchBar compact />
        </div>
      </div>
    </header>
  );
}
