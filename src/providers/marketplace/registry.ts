import "server-only";

import { FlipkartAffiliateProvider } from "@/providers/marketplace/flipkart-affiliate.provider";
import type { MarketplaceProvider } from "@/providers/marketplace/marketplace-provider";

const registeredProviders: readonly MarketplaceProvider[] = [
  new FlipkartAffiliateProvider(),
];

export function listMarketplaceProviders(): readonly MarketplaceProvider[] {
  return registeredProviders;
}

export function getMarketplaceProvider(
  providerId: string,
): MarketplaceProvider | undefined {
  return registeredProviders.find((provider) => provider.providerId === providerId);
}
