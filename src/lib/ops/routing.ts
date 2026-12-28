export const CANONICAL_PRODUCTION_HOST = "dapperdrop.online";
export const WWW_PRODUCTION_HOST = "www.dapperdrop.online";

const MAINTENANCE_EXEMPT_PREFIXES = [
  "/maintenance",
  "/api/health",
  "/api/cron",
] as const;

export function isMaintenanceModeEnabled(
  envValue: string | undefined = process.env.MAINTENANCE_MODE,
): boolean {
  return envValue?.trim().toLowerCase() === "true";
}

export function isMaintenanceExemptPath(pathname: string): boolean {
  return MAINTENANCE_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Prevents development fixture prices, ratings, or placeholder brands from ever
 * rendering on the canonical production deployment (`https://dapperdrop.online`)
 * if Supabase credentials are accidentally missing.
 */
export function isDemoFixtureFallbackAllowed(): boolean {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().toLowerCase();
  if (
    process.env.NODE_ENV === "production" &&
    siteUrl.startsWith(`https://${CANONICAL_PRODUCTION_HOST}`)
  ) {
    return false;
  }
  return true;
}

/**
 * Returns the canonical HTTPS redirect target when traffic hits `www.dapperdrop.online`.
 * Returns `null` for all other hosts (including local/staging/preview domains).
 */
export function getCanonicalHostRedirectUrl(request: Request): URL | null {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const rawHost = (forwardedHost || request.headers.get("host") || "")
    .trim()
    .toLowerCase();
  const hostWithoutPort = rawHost.split(":")[0] ?? "";

  if (hostWithoutPort !== WWW_PRODUCTION_HOST) {
    return null;
  }

  try {
    const reqUrl = new URL(request.url);
    return new URL(
      `${reqUrl.pathname}${reqUrl.search}`,
      `https://${CANONICAL_PRODUCTION_HOST}`,
    );
  } catch {
    return new URL(`https://${CANONICAL_PRODUCTION_HOST}/`);
  }
}
