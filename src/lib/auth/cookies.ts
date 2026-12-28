import { getPublicEnv } from "@/config/env.public";

export interface AuthCookieOptions {
  domain?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  sameSite?: "lax" | "strict" | "none" | boolean;
  secure?: boolean;
  partitioned?: boolean;
  priority?: "low" | "medium" | "high";
}

/**
 * Determines whether auth cookies must set the `Secure` attribute.
 * Production HTTPS requests/origins always enforce `Secure=true`; local `http://localhost`
 * / `http://127.0.0.1` HTTP traffic keeps `Secure=false` so SSR cookies persist locally.
 */
export function resolveSecureAuthCookieFlag(context?: {
  requestUrl?: string;
  forwardedProto?: string | null;
}): boolean {
  if (context?.forwardedProto?.toLowerCase() === "https") {
    return true;
  }

  if (context?.requestUrl) {
    try {
      const parsed = new URL(context.requestUrl);
      if (parsed.protocol === "https:") {
        return true;
      }
      if (
        parsed.protocol === "http:" &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
      ) {
        return false;
      }
    } catch {
      // Fall through to site configuration check.
    }
  }

  const siteUrlEnvName = "NEXT_PUBLIC_SITE_URL";
  const runtimeSiteUrl = process.env[siteUrlEnvName];
  if (runtimeSiteUrl) {
    return (
      process.env.NODE_ENV === "production" && runtimeSiteUrl.startsWith("https://")
    );
  }

  try {
    const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
    return (
      process.env.NODE_ENV === "production" &&
      NEXT_PUBLIC_SITE_URL.startsWith("https://")
    );
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

/**
 * Enforces `HttpOnly`, strict/lax `SameSite`, root `Path`, and HTTPS `Secure`
 * settings across Supabase SSR cookies while preserving `maxAge: 0` deletion hints.
 */
export function hardenAuthCookieOptions(
  options: AuthCookieOptions | undefined,
  isSecure: boolean,
): AuthCookieOptions {
  const sameSite = options?.sameSite === "strict" ? "strict" : "lax";
  return {
    ...options,
    httpOnly: true,
    sameSite,
    secure: isSecure,
    path: options?.path ?? "/",
  };
}
