import "server-only";

import { getServerEnv } from "@/config/env.server";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  marketplaceSearchQuerySchema,
  type MarketplaceProvider,
  type MarketplaceSearchQuery,
  type NormalizedMarketplaceOffer,
} from "@/providers/marketplace/marketplace-provider";
import { ConfigurationError, ExternalProviderError } from "@/utils/errors";

/**
 * Server-only adapter for the official Flipkart Affiliate Product Feed API.
 *
 * Strictly uses official affiliate credentials configured via environment
 * variables. Unapproved HTML scraping or unauthenticated crawling is prohibited.
 */
export class FlipkartAffiliateProvider implements MarketplaceProvider {
  public readonly providerId = "flipkart-affiliate";
  public readonly displayName = "Flipkart Affiliate API";

  public isConfigured(): boolean {
    const env = getServerEnv();
    return Boolean(env.FLIPKART_AFFILIATE_ID && env.FLIPKART_AFFILIATE_TOKEN);
  }

  public async searchOffers(
    rawQuery: MarketplaceSearchQuery,
  ): Promise<NormalizedMarketplaceOffer[]> {
    const query = parseWithSchema(
      marketplaceSearchQuerySchema,
      rawQuery,
      "Invalid marketplace search parameters.",
    );

    if (!this.isConfigured()) {
      throw new ConfigurationError(
        "Flipkart Affiliate credentials are not configured in server environment.",
      );
    }

    // Phase 03 implements the live Flipkart Affiliate Feed API client & response mapper.
    // Fail explicitly rather than fabricating mock product offers.
    throw new ExternalProviderError(
      this.providerId,
      `Flipkart Affiliate feed client for query "${query.query}" is scheduled for Phase 03.`,
    );
  }
}
