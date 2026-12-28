export const ALLOWED_AD_PLACEMENT_SURFACES = [
  "HOME_INLINE",
  "CATEGORY_INLINE",
  "EDITORIAL_INLINE",
] as const;

export type AdPlacementSurface = (typeof ALLOWED_AD_PLACEMENT_SURFACES)[number];

export const DISALLOWED_AD_PATH_PREFIXES = [
  "/admin",
  "/login",
  "/register",
  "/verify-otp",
  "/auth",
  "/account",
  "/go",
  "/saved",
  "/compare",
  "/notifications",
] as const;

const ADSENSE_PUB_REGEX = /^ca-pub-\d{10,20}$/;
const ADSENSE_SLOT_REGEX = /^\d{6,20}$/;

export function isAdAllowedOnPathname(
  rawPathname: string | null | undefined,
  surface: AdPlacementSurface,
): boolean {
  if (!rawPathname) {
    return false;
  }

  const pathname = rawPathname.trim().toLowerCase();
  if (!pathname || pathname === "/search") {
    return false;
  }

  if (
    DISALLOWED_AD_PATH_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return false;
  }

  switch (surface) {
    case "HOME_INLINE":
      return pathname === "/";
    case "CATEGORY_INLINE":
      return (
        pathname === "/men" ||
        pathname.startsWith("/men/") ||
        pathname === "/deals" ||
        pathname.startsWith("/deals/") ||
        pathname === "/brands" ||
        pathname.startsWith("/brands/")
      );
    case "EDITORIAL_INLINE":
      return pathname === "/guides" || pathname.startsWith("/guides/");
  }
}

export interface AdSlotRenderDecisionInput {
  settingsEnabled: boolean;
  slotEnabled: boolean;
  publisherId?: string | null;
  adsenseSlotId?: string | null;
  advertisingConsentGranted: boolean;
  insideModal?: boolean;
  pathname: string | null | undefined;
  surface: AdPlacementSurface;
}

export function shouldRenderAdSlot(input: AdSlotRenderDecisionInput): boolean {
  if (input.insideModal) {
    return false;
  }
  if (!input.settingsEnabled || !input.slotEnabled) {
    return false;
  }
  if (!input.advertisingConsentGranted) {
    return false;
  }
  const cleanPub = input.publisherId?.trim() ?? "";
  const cleanSlot = input.adsenseSlotId?.trim() ?? "";
  if (!ADSENSE_PUB_REGEX.test(cleanPub) || !ADSENSE_SLOT_REGEX.test(cleanSlot)) {
    return false;
  }
  return isAdAllowedOnPathname(input.pathname, input.surface);
}

export interface SponsoredMetadataView {
  readonly label: string;
  readonly sponsorName: string | null;
  readonly disclosureText: string;
}

export function formatSponsoredMetadata(params: {
  isSponsored?: boolean | null;
  sponsorName?: string | null;
  sponsorshipDisclosure?: string | null;
}): SponsoredMetadataView | null {
  if (!params.isSponsored) {
    return null;
  }

  const sponsorName = params.sponsorName?.trim() || null;
  const disclosureText =
    params.sponsorshipDisclosure?.trim() ||
    (sponsorName
      ? `Sponsored partner placement with ${sponsorName}. Marked separately from organic editorial rankings.`
      : "Sponsored partner placement. Clearly distinguished from organic editorial rankings.");

  return {
    label: sponsorName ? `Sponsored • ${sponsorName}` : "Sponsored Partnership",
    sponsorName,
    disclosureText,
  };
}
