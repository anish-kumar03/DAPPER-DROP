"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import type { StorefrontCategoryGroup } from "@/types/domain";

export function DesktopMegaMenu() {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenSlug(null);
      }
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenSlug(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const activeCategory: StorefrontCategoryGroup | undefined =
    STOREFRONT_CATEGORIES.find((cat) => cat.slug === openSlug);

  return (
    <div
      ref={containerRef}
      className="relative hidden items-center gap-1 lg:flex"
      onMouseLeave={() => setOpenSlug(null)}
    >
      {STOREFRONT_CATEGORIES.map((category) => {
        const isOpen = openSlug === category.slug;
        return (
          <div
            key={category.slug}
            className="relative"
            onMouseEnter={() => setOpenSlug(category.slug)}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`mega-menu-${category.slug}`}
              onClick={() => setOpenSlug(isOpen ? null : category.slug)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                isOpen
                  ? "bg-[#EAF5FF] text-[#172B40]"
                  : "text-[#172B40] hover:bg-[#EAF5FF]/70",
              )}
            >
              <span>{category.name}</span>
              <ChevronDown
                className={cn("size-3.5 transition-transform", isOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          </div>
        );
      })}

      {activeCategory ? (
        <div
          id={`mega-menu-${activeCategory.slug}`}
          role="region"
          aria-label={`${activeCategory.name} subcategories`}
          className="fixed top-[104px] left-1/2 z-50 w-[min(94vw,960px)] -translate-x-1/2 rounded-2xl border border-border bg-white p-6 shadow-xl"
        >
          <div className="grid gap-6 md:grid-cols-12">
            <div className="space-y-4 md:col-span-8">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Men&apos;s Department
                  </p>
                  <h3 className="text-base font-bold text-foreground">
                    {activeCategory.name}
                  </h3>
                </div>
                <Link
                  href={activeCategory.href}
                  onClick={() => setOpenSlug(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B40] underline-offset-4 hover:underline"
                >
                  View all {activeCategory.name}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {activeCategory.subcategories.map((sub) => (
                  <li key={sub.slug}>
                    <Link
                      href={sub.href}
                      onClick={() => setOpenSlug(null)}
                      className="block rounded-xl border border-transparent p-2.5 transition-colors hover:border-[#E5EDF5] hover:bg-[#F7FAFD]"
                    >
                      <span className="block text-sm font-semibold text-foreground">
                        {sub.name}
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                        {sub.description}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-border bg-[#F7FAFD] p-4 md:col-span-4">
              <div className="space-y-3">
                <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-[#EAF5FF]">
                  <Image
                    src={activeCategory.campaignImage}
                    alt={activeCategory.campaignAlt}
                    fill
                    loading="eager"
                    sizes="280px"
                    className="object-cover"
                  />
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {activeCategory.summary}
                </p>
              </div>
              <Link
                href={activeCategory.href}
                onClick={() => setOpenSlug(null)}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8FC9F4] px-3 py-2 text-xs font-semibold text-[#172B40] transition-colors hover:bg-[#66B3ED]"
              >
                Explore {activeCategory.name}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
