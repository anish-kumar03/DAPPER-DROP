import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getRequiredSupabaseServiceConfig } from "@/config/env.server";
import type { Database } from "@/lib/db/types";

/**
 * Privileged Supabase service-role client.
 *
 * SECURITY: Bypasses Row-Level Security. Use strictly in trusted server jobs,
 * verified webhooks, or cron workflows after explicit authorization checks.
 */
export function createSupabaseAdminClient() {
  const { supabaseUrl, serviceRoleKey } = getRequiredSupabaseServiceConfig();

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
