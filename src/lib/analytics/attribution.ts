import { z } from "zod";

export const ACQUISITION_CHANNELS = [
  "organic_search",
  "paid_search",
  "social_media",
  "direct",
  "referral",
] as const;

export type AcquisitionChannel = (typeof ACQUISITION_CHANNELS)[number];

export const attributionSnapshotSchema = z.object({
  utmSource: z.string().trim().max(100).nullable().optional(),
  utmMedium: z.string().trim().max(100).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  utmTerm: z.string().trim().max(120).nullable().optional(),
  utmContent: z.string().trim().max(120).nullable().optional(),
  gclidPresent: z.boolean().default(false),
  fbclidPresent: z.boolean().default(false),
  ref: z.string().trim().max(100).nullable().optional(),
  acquisitionChannel: z.enum(ACQUISITION_CHANNELS).default("direct"),
  landingPath: z.string().trim().max(240).nullable().optional(),
  attributionId: z.string().trim().max(64).nullable().optional(),
  capturedAt: z.string().trim().max(60).optional(),
});

export type AttributionSnapshot = z.infer<typeof attributionSnapshotSchema>;

const PAID_MEDIUM_REGEX =
  /^(cpc|ppc|paid_search|paid-search|sem|search_ads|google_ads)$/i;
const SOCIAL_MEDIUM_REGEX =
  /^(social|social_media|social-media|paid_social|paid-social|smm)$/i;
const SOCIAL_SOURCE_OR_HOST_REGEX =
  /(instagram|facebook|fb|meta|threads|twitter|x\.com|t\.co|youtube|pinterest|reddit|linkedin)/i;
const SEARCH_ENGINE_HOST_REGEX =
  /(google\.|bing\.com|duckduckgo\.com|search\.yahoo\.|ecosia\.org|search\.brave\.com)/i;

function cleanOptionalParam(
  value: string | null | undefined,
  maxLen = 100,
): string | null {
  if (!value) {
    return null;
  }
  const clean = value
    .trim()
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, maxLen);
  return clean.length > 0 ? clean : null;
}

function safeHostnameFromUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null;
  }
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function classifyAcquisitionChannel(params: {
  utmSource?: string | null;
  utmMedium?: string | null;
  gclidPresent?: boolean;
  fbclidPresent?: boolean;
  referrerUrl?: string | null;
  siteHostname?: string | null;
  ref?: string | null;
}): AcquisitionChannel {
  const medium = params.utmMedium?.trim() ?? "";
  const source = params.utmSource?.trim() ?? "";

  if (params.gclidPresent || PAID_MEDIUM_REGEX.test(medium)) {
    return "paid_search";
  }

  if (
    params.fbclidPresent ||
    SOCIAL_MEDIUM_REGEX.test(medium) ||
    SOCIAL_SOURCE_OR_HOST_REGEX.test(source)
  ) {
    return "social_media";
  }

  if (medium.toLowerCase() === "organic") {
    return "organic_search";
  }

  const refHost = safeHostnameFromUrl(params.referrerUrl);
  const currentHost = params.siteHostname?.toLowerCase() ?? "dapperdrop.online";

  if (refHost && refHost !== currentHost && !refHost.endsWith(`.${currentHost}`)) {
    if (SEARCH_ENGINE_HOST_REGEX.test(refHost)) {
      return "organic_search";
    }
    if (SOCIAL_SOURCE_OR_HOST_REGEX.test(refHost)) {
      return "social_media";
    }
    return "referral";
  }

  if (source || medium || params.ref) {
    return "referral";
  }

  return "direct";
}

export function buildCompactAttributionId(params: {
  acquisitionChannel: AcquisitionChannel;
  utmCampaign?: string | null;
  utmSource?: string | null;
}): string {
  const sourcePart = (params.utmSource ?? params.acquisitionChannel)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .slice(0, 18);
  const campPart = (params.utmCampaign ?? "evergreen")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .slice(0, 24);
  return `${params.acquisitionChannel}_${sourcePart}_${campPart}`
    .replace(/-+/g, "-")
    .slice(0, 48);
}

export function extractAttributionFromSearchParams(params: {
  searchParams: URLSearchParams;
  referrerUrl?: string | null;
  landingPath?: string | null;
  siteHostname?: string | null;
  nowIso?: string;
}): AttributionSnapshot {
  const utmSource = cleanOptionalParam(params.searchParams.get("utm_source"), 100);
  const utmMedium = cleanOptionalParam(params.searchParams.get("utm_medium"), 100);
  const utmCampaign = cleanOptionalParam(params.searchParams.get("utm_campaign"), 120);
  const utmTerm = cleanOptionalParam(params.searchParams.get("utm_term"), 120);
  const utmContent = cleanOptionalParam(params.searchParams.get("utm_content"), 120);
  const ref = cleanOptionalParam(params.searchParams.get("ref"), 100);
  const gclidPresent = Boolean(
    cleanOptionalParam(params.searchParams.get("gclid"), 120),
  );
  const fbclidPresent = Boolean(
    cleanOptionalParam(params.searchParams.get("fbclid"), 120),
  );

  const acquisitionChannel = classifyAcquisitionChannel({
    utmSource,
    utmMedium,
    gclidPresent,
    fbclidPresent,
    referrerUrl: params.referrerUrl,
    siteHostname: params.siteHostname,
    ref,
  });

  const landingPath = cleanOptionalParam(params.landingPath, 240);

  return {
    utmSource,
    utmMedium,
    utmCampaign,
    utmTerm,
    utmContent,
    gclidPresent,
    fbclidPresent,
    ref,
    acquisitionChannel,
    landingPath,
    attributionId: buildCompactAttributionId({
      acquisitionChannel,
      utmCampaign,
      utmSource,
    }),
    capturedAt: params.nowIso ?? new Date().toISOString(),
  };
}

/**
 * Appends sanitized campaign and source-page attribution parameters onto an internal
 * `/go/[offerId]` path without modifying external URLs directly.
 */
export function buildTrackedOutboundHref(params: {
  baseGoHref: string;
  sourcePage?: string | null;
  attribution?: AttributionSnapshot | null;
}): string {
  if (!params.baseGoHref.startsWith("/go/")) {
    return params.baseGoHref;
  }

  const query = new URLSearchParams();
  if (params.sourcePage && params.sourcePage.startsWith("/")) {
    query.set("src", params.sourcePage.slice(0, 180));
  }
  const attr = params.attribution;
  if (attr) {
    query.set("ch", attr.acquisitionChannel);
    if (attr.utmSource) query.set("utm_source", attr.utmSource);
    if (attr.utmMedium) query.set("utm_medium", attr.utmMedium);
    if (attr.utmCampaign) query.set("utm_campaign", attr.utmCampaign);
    if (attr.utmContent) query.set("utm_content", attr.utmContent);
    if (attr.attributionId) query.set("aid", attr.attributionId);
  }

  const qs = query.toString();
  return qs ? `${params.baseGoHref}?${qs}` : params.baseGoHref;
}

/**
 * Preserves approved marketplace affiliate parameters without duplicating `affid`
 * and optionally populates a safe, non-PII Flipkart `affExtParam1` sub-tracking
 * token when none is already set on the URL.
 */
export function buildAttributedDestinationUrl(params: {
  destinationUrl: string;
  marketplaceCode: string;
  attributionId?: string | null;
}): string {
  let parsed: URL;
  try {
    parsed = new URL(params.destinationUrl.trim());
  } catch {
    return params.destinationUrl;
  }

  const safeAttribution = params.attributionId
    ?.trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48);

  // Deduplicate any accidentally repeated affiliate ID params while preserving primary value
  const affIds = parsed.searchParams.getAll("affid").filter(Boolean);
  if (affIds.length > 1) {
    parsed.searchParams.delete("affid");
    parsed.searchParams.set("affid", affIds[0]!);
  }

  if (
    params.marketplaceCode.toLowerCase() === "flipkart" &&
    safeAttribution &&
    !parsed.searchParams.has("affExtParam1")
  ) {
    parsed.searchParams.set("affExtParam1", safeAttribution);
  }

  return parsed.toString();
}
