import { z } from "zod";

export const DD_CONSENT_STORAGE_KEY = "dapper-drop:consent:v1";
export const DD_CONSENT_COOKIE_NAME = "dd_consent_v1";
export const DD_CONSENT_EVENT = "dapper-drop:consent-updated";

export const DD_ATTRIBUTION_STORAGE_KEY = "dapper-drop:attribution:v1";
export const DD_VISITOR_TOKEN_KEY = "dapper-drop:visitor-token:v1";

export const consentPreferencesSchema = z.object({
  version: z.literal(1).default(1),
  essential: z.literal(true).default(true),
  analytics: z.boolean().default(false),
  advertising: z.boolean().default(false),
  decided: z.boolean().default(false),
  updatedAt: z.string().trim().max(60).default(""),
});

export type ConsentPreferences = z.infer<typeof consentPreferencesSchema>;

export const DEFAULT_CONSENT_PREFERENCES: ConsentPreferences = {
  version: 1,
  essential: true,
  analytics: false,
  advertising: false,
  decided: false,
  updatedAt: "",
};

export function parseConsentPreferences(
  raw: string | null | undefined,
): ConsentPreferences {
  if (!raw || !raw.trim()) {
    return DEFAULT_CONSENT_PREFERENCES;
  }

  const candidate = raw.trim().startsWith("%7B")
    ? decodeURIComponent(raw.trim())
    : raw.trim();

  try {
    const parsedJson: unknown = JSON.parse(candidate);
    const validated = consentPreferencesSchema.safeParse(parsedJson);
    if (!validated.success) {
      return DEFAULT_CONSENT_PREFERENCES;
    }
    return validated.data;
  } catch {
    return DEFAULT_CONSENT_PREFERENCES;
  }
}

export function serializeConsentPreferences(prefs: ConsentPreferences): string {
  return JSON.stringify({
    version: 1,
    essential: true,
    analytics: Boolean(prefs.analytics),
    advertising: Boolean(prefs.advertising),
    decided: Boolean(prefs.decided),
    updatedAt: prefs.updatedAt || new Date().toISOString(),
  });
}

export interface GtagConsentUpdateState {
  analytics_storage: "granted" | "denied";
  ad_storage: "granted" | "denied";
  ad_user_data: "granted" | "denied";
  ad_personalization: "granted" | "denied";
  functionality_storage: "granted";
  security_storage: "granted";
}

export function buildGtagConsentState(
  prefs: ConsentPreferences,
): GtagConsentUpdateState {
  return {
    analytics_storage: prefs.analytics ? "granted" : "denied",
    ad_storage: prefs.advertising ? "granted" : "denied",
    ad_user_data: prefs.advertising ? "granted" : "denied",
    ad_personalization: prefs.advertising ? "granted" : "denied",
    functionality_storage: "granted",
    security_storage: "granted",
  };
}
