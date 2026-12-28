import { getPublicEnv } from "@/config/env.public";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function normalizeOriginCandidate(value: string | null | undefined): string | null {
  if (!value || value === "null") {
    return null;
  }
  try {
    return new URL(value).origin.toLowerCase();
  } catch {
    return null;
  }
}

function collectAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  try {
    const reqUrl = new URL(request.url);
    allowed.add(reqUrl.origin.toLowerCase());
  } catch {
    // Ignore unparseable request.url fallback
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (host) {
    const protoHeader = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      ?.toLowerCase();
    const fallbackProto =
      host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
    const proto =
      protoHeader === "http" || protoHeader === "https" ? protoHeader : fallbackProto;
    const hostOrigin = normalizeOriginCandidate(`${proto}://${host}`);
    if (hostOrigin) {
      allowed.add(hostOrigin);
    }
    const altProto = proto === "https" ? "http" : "https";
    const altOrigin = normalizeOriginCandidate(`${altProto}://${host}`);
    if (altOrigin) {
      allowed.add(altOrigin);
    }
  }

  const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const envOrigin = normalizeOriginCandidate(rawSiteUrl);
  if (envOrigin) {
    allowed.add(envOrigin);
  } else {
    try {
      const publicSiteOrigin = normalizeOriginCandidate(
        getPublicEnv().NEXT_PUBLIC_SITE_URL,
      );
      if (publicSiteOrigin) {
        allowed.add(publicSiteOrigin);
      }
    } catch {
      // Ignore uninitialized env fallback
    }
  }

  return allowed;
}

/**
 * Verifies same-origin guarantees on state-changing browser requests.
 * Rejects mismatched `Origin` headers and `Sec-Fetch-Site: cross-site` attempts
 * while allowing server-to-server invocations that omit browser Origin metadata.
 */
export function isSameOriginMutationAllowed(request: Request): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return true;
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const originHeader = request.headers.get("origin");
  if (originHeader === null) {
    const refererHeader = request.headers.get("referer");
    if (!refererHeader) {
      return true;
    }
    const refererOrigin = normalizeOriginCandidate(refererHeader);
    if (!refererOrigin) {
      return false;
    }
    return collectAllowedOrigins(request).has(refererOrigin);
  }

  const normalizedOrigin = normalizeOriginCandidate(originHeader);
  if (!normalizedOrigin) {
    return false;
  }

  return collectAllowedOrigins(request).has(normalizedOrigin);
}
