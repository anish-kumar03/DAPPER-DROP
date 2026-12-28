import "server-only";

import { isSupabaseAuthConfigured } from "@/lib/db/supabase-server";
import { isDemoFixtureFallbackAllowed } from "@/lib/ops/routing";
import { FixtureSearchProvider } from "@/providers/search/fixture-search.provider";
import { PostgresSearchProvider } from "@/providers/search/postgres-search.provider";
import type { SearchProvider } from "@/providers/search/search-provider";

const postgresSearchProvider = new PostgresSearchProvider();
const fixtureSearchProvider = new FixtureSearchProvider();

const unconfiguredProductionSearchProvider: SearchProvider = {
  providerId: "unconfigured-production-empty",
  async searchCatalog(query) {
    return {
      dataMode: "database",
      items: [],
      totalItems: 0,
      currentPage: query.page,
      totalPages: 0,
      pageSize: query.limit,
      facets: {
        categories: [],
        brands: [],
        marketplaces: [],
        sizes: [],
        colors: [],
        hasRatedProducts: false,
      },
    };
  },
  async getSuggestions() {
    return { suggestions: [], popularSearches: [], recentSearches: [] };
  },
  async getPopularSearches() {
    return [];
  },
};

/**
 * Returns the active discovery SearchProvider. Uses PostgreSQL FTS whenever
 * Supabase credentials exist; falls back to FixtureSearchProvider only in
 * non-production/non-canonical preview environments, and returns an honest
 * empty catalog on canonical production if DB credentials are absent.
 */
export function resolveSearchProvider(): SearchProvider {
  if (isSupabaseAuthConfigured()) {
    return postgresSearchProvider;
  }
  return isDemoFixtureFallbackAllowed()
    ? fixtureSearchProvider
    : unconfiguredProductionSearchProvider;
}
