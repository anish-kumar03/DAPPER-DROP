import "server-only";

import { getRuntimeSupabasePublicConfig } from "@/config/env.server";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { discoveryRepository } from "@/repositories";
import type {
  DiscoverySearchResponse,
  ParsedDiscoveryQuery,
  PopularSearchTerm,
  SearchProvider,
  SearchSuggestionsResult,
} from "@/providers/search/search-provider";

/**
 * Primary production SearchProvider backed by PostgreSQL Full-Text Search
 * (`search_vector`), GIN indexes, and the `search_discovery_products` RPC.
 */
export class PostgresSearchProvider implements SearchProvider {
  public readonly providerId = "postgres-fts";

  public async searchCatalog(
    query: ParsedDiscoveryQuery,
  ): Promise<DiscoverySearchResponse> {
    const client = await createSupabaseServerClient();
    const config = getRuntimeSupabasePublicConfig();
    return discoveryRepository.searchDiscoveryProductsDb(
      client,
      query,
      config?.supabaseUrl,
    );
  }

  public async getSuggestions(params: {
    q: string;
    userId?: string | null;
  }): Promise<SearchSuggestionsResult> {
    const client = await createSupabaseServerClient();
    return discoveryRepository.getSearchSuggestionsDb(client, params);
  }

  public async getPopularSearches(limit = 8): Promise<readonly PopularSearchTerm[]> {
    const client = await createSupabaseServerClient();
    return discoveryRepository.getPopularSearchTermsDb(client, limit);
  }
}
