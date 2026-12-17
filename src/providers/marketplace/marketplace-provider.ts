import { z } from "zod";
import type { CurrencyCode, DepartmentSlug } from "@/types/domain";

export const marketplaceSearchQuerySchema = z.object({
  query: z.string().trim().min(1).max(120),
  department: z
    .enum(["menswear", "essentials", "footwear", "deal-discovery"])
    .optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type MarketplaceSearchQuery = z.infer<typeof marketplaceSearchQuerySchema>;

export interface NormalizedMarketplaceOffer {
  readonly providerId: string;
  readonly externalProductId: string;
  readonly title: string;
  readonly brand: string;
  readonly department: DepartmentSlug;
  readonly affiliateUrl: string;
  readonly imageUrl: string | null;
  readonly currency: CurrencyCode;
  readonly originalPriceMinor: number;
  readonly salePriceMinor: number;
  readonly discountPercent: number;
  readonly inStock: boolean;
  readonly fetchedAt: string;
}

export interface MarketplaceProvider {
  readonly providerId: string;
  readonly displayName: string;
  isConfigured(): boolean;
  searchOffers(query: MarketplaceSearchQuery): Promise<NormalizedMarketplaceOffer[]>;
}
