/**
 * Sanitizes post-authentication redirect paths to prevent open-redirect vulnerabilities.
 * Only relative same-origin paths beginning with a single `/` are permitted.
 */
export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/account",
): string {
  if (!candidate) {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n")
  ) {
    return fallback;
  }

  return trimmed;
}
