import "server-only";

import { isSupabaseAuthConfigured } from "@/lib/db/supabase-server";
import { FixtureSearchProvider } from "@/providers/search/fixture-search.provider";
import { PostgresSearchProvider } from "@/providers/search/postgres-search.provider";
import type { SearchProvider } from "@/providers/search/search-provider";

const postgresSearchProvider = new PostgresSearchProvider();
const fixtureSearchProvider = new FixtureSearchProvider();

/**
 * Returns the active discovery SearchProvider. Uses PostgreSQL FTS whenever
 * Supabase credentials exist; falls back cleanly to FixtureSearchProvider only
 * in unconfigured build/local preview environments.
 */
export function resolveSearchProvider(): SearchProvider {
  return isSupabaseAuthConfigured() ? postgresSearchProvider : fixtureSearchProvider;
}
