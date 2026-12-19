"use client";

import { useState } from "react";
import type { DiscoveryProductVariant } from "@/providers/search/search-provider";

interface ProductVariantsPanelProps {
  variants: readonly DiscoveryProductVariant[];
  isOwnedProduct?: boolean;
}

export function ProductVariantsPanel({
  variants,
  isOwnedProduct = false,
}: ProductVariantsPanelProps) {
  const uniqueSizes = Array.from(
    new Set(
      variants
        .map((v) => v.sizeCode)
        .filter((s): s is string => typeof s === "string" && s.length > 0),
    ),
  );
  const uniqueColors = Array.from(
    new Map(
      variants
        .filter((v) => typeof v.colorName === "string" && v.colorName.length > 0)
        .map((v) => [v.colorName as string, v.colorHex]),
    ).entries(),
  );

  const [selectedSize, setSelectedSize] = useState<string | null>(
    uniqueSizes[0] ?? null,
  );
  const [selectedColor, setSelectedColor] = useState<string | null>(
    uniqueColors[0]?.[0] ?? null,
  );

  if (variants.length === 0) {
    return null;
  }

  const matchedVariant =
    variants.find(
      (v) =>
        (!selectedSize || v.sizeCode === selectedSize) &&
        (!selectedColor || v.colorName === selectedColor),
    ) ?? variants[0];

  return (
    <div className="space-y-3">
      {uniqueColors.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-foreground">
            Colour:{" "}
            <span className="font-normal text-muted-foreground">
              {selectedColor ?? "Standard"}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {uniqueColors.map(([colorName, colorHex]) => {
              const active = selectedColor === colorName;
              return (
                <button
                  key={colorName}
                  type="button"
                  onClick={() => setSelectedColor(colorName)}
                  aria-pressed={active}
                  className={
                    active
                      ? "inline-flex items-center gap-1.5 rounded-lg border-2 border-[#66B3ED] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                      : "inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {colorHex ? (
                    <span
                      className="size-3 rounded-full border border-black/15"
                      style={{ backgroundColor: colorHex }}
                      aria-hidden="true"
                    />
                  ) : null}
                  {colorName}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {uniqueSizes.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-foreground">Available Sizes</p>
          <div className="flex flex-wrap gap-2">
            {uniqueSizes.map((size) => {
              const active = selectedSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-lg border-2 border-[#66B3ED] bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40]"
                      : "rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {matchedVariant ? (
        <p className="text-[11px] text-muted-foreground">
          Selected SKU:{" "}
          <span className="font-mono font-medium">{matchedVariant.sku}</span>
          {isOwnedProduct && matchedVariant.inventoryQuantity !== null
            ? ` • ${matchedVariant.inventoryQuantity} units available`
            : null}
        </p>
      ) : null}
    </div>
  );
}
