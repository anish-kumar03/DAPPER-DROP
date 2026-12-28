import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getRuntimeSupabasePublicConfig } from "@/config/env.server";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import {
  hardenAuthCookieOptions,
  resolveSecureAuthCookieFlag,
} from "@/lib/auth/cookies";
import { isSameOriginMutationAllowed } from "@/lib/auth/origin";
import {
  getCanonicalHostRedirectUrl,
  isMaintenanceExemptPath,
  isMaintenanceModeEnabled,
} from "@/lib/ops/routing";
import type { Database } from "@/lib/db/types";

const PROTECTED_PREFIXES = ["/account", "/admin"] as const;
const AUTH_ENTRY_PATHS = new Set(["/login", "/register", "/verify-otp"]);
const CSRF_EXEMPT_API_PREFIXES = ["/api/cron"] as const;

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Next.js 16 Proxy: validates/refreshes Supabase SSR auth cookies cleanly on request
 * boundaries and enforces optimistic fail-closed redirects for private routes.
 * Authoritative RBAC and RLS checks still run in Server Components and Route Handlers.
 */
export async function proxy(request: NextRequest) {
  const canonicalRedirect = getCanonicalHostRedirectUrl(request);
  if (canonicalRedirect) {
    return NextResponse.redirect(canonicalRedirect, 308);
  }

  const pathname = request.nextUrl.pathname;
  const isProtectedRoute = matchesPrefix(pathname, PROTECTED_PREFIXES);
  const isAuthEntryRoute = AUTH_ENTRY_PATHS.has(pathname);
  const isApiRoute = pathname === "/api" || pathname.startsWith("/api/");

  if (isMaintenanceModeEnabled() && !isMaintenanceExemptPath(pathname)) {
    if (isApiRoute) {
      return NextResponse.json(
        {
          code: "SERVICE_UNAVAILABLE",
          message: "Dapper Drop is undergoing brief scheduled maintenance.",
          statusCode: 503,
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": "300",
          },
        },
      );
    }

    const maintenanceUrl = new URL("/maintenance", request.url);
    return NextResponse.rewrite(maintenanceUrl, {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": "300",
      },
    });
  }

  if (
    isApiRoute &&
    !matchesPrefix(pathname, CSRF_EXEMPT_API_PREFIXES) &&
    !isSameOriginMutationAllowed(request)
  ) {
    return NextResponse.json(
      {
        code: "FORBIDDEN",
        message: "Cross-origin state-changing request rejected.",
        statusCode: 403,
      },
      {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  let response = NextResponse.next({
    request,
  });

  const supabaseConfig = getRuntimeSupabasePublicConfig();

  const hasSupabaseAuthCookie = request.cookies
    .getAll()
    .some(
      (cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"),
    );

  if (!supabaseConfig || !hasSupabaseAuthCookie) {
    if (isProtectedRoute) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set(
        "next",
        sanitizeRedirectPath(`${pathname}${request.nextUrl.search}`),
      );
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const isSecure = resolveSecureAuthCookieFlag({
    requestUrl: request.url,
    forwardedProto: request.headers.get("x-forwarded-proto"),
  });

  const supabase = createServerClient<Database>(
    supabaseConfig.supabaseUrl,
    supabaseConfig.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({
            request,
          });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(
              name,
              value,
              hardenAuthCookieOptions(options, isSecure),
            );
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isProtectedRoute && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set(
      "next",
      sanitizeRedirectPath(`${pathname}${request.nextUrl.search}`),
    );
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthEntryRoute && user) {
    const nextDest = sanitizeRedirectPath(
      request.nextUrl.searchParams.get("next"),
      "/account",
    );
    return NextResponse.redirect(new URL(nextDest, request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|apple-icon|opengraph-image|twitter-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
