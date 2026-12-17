import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { getRuntimeSupabasePublicConfig } from "@/config/env.server";
import {
  hardenAuthCookieOptions,
  resolveSecureAuthCookieFlag,
} from "@/lib/auth/cookies";
import type { Database } from "@/lib/db/types";
import { ConfigurationError } from "@/utils/errors";

/**
 * Returns true when public Supabase Auth credentials are configured in the server runtime.
 */
export function isSupabaseAuthConfigured(): boolean {
  return getRuntimeSupabasePublicConfig() !== null;
}

/**
 * Creates a request-scoped Supabase client bound to Next.js cookies for SSR
 * session authentication and Row-Level Security enforcement.
 */
export async function createSupabaseServerClient() {
  const config = getRuntimeSupabasePublicConfig();
  if (!config) {
    throw new ConfigurationError(
      "Missing or invalid Supabase runtime URL or anonymous key.",
    );
  }

  const cookieStore = await cookies();
  const headerStore = await headers();
  const isSecure = resolveSecureAuthCookieFlag({
    forwardedProto: headerStore.get("x-forwarded-proto"),
  });

  return createServerClient<Database>(config.supabaseUrl, config.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, hardenAuthCookieOptions(options, isSecure));
          }
        } catch {
          // Setting cookies from a Server Component is ignored when proxy.ts
          // refreshes sessions on the response boundary.
        }
      },
    },
  });
}
