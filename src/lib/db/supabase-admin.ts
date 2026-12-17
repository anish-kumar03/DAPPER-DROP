import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getRequiredPublicEnv } from "@/config/env.public";
import { getRequiredServerEnv } from "@/config/env.server";
import type { Database } from "@/lib/db/types";

/**
 * Privileged Supabase service-role client.
 *
 * SECURITY: Bypasses Row-Level Security. Use strictly in trusted server jobs,
 * verified webhooks, or cron workflows after explicit authorization checks.
 */
export function createSupabaseAdminClient() {
  const { NEXT_PUBLIC_SUPABASE_URL } = getRequiredPublicEnv();
  const { SUPABASE_SERVICE_ROLE_KEY } = getRequiredServerEnv();

  return createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
