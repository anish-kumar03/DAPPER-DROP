import { z } from "zod";

const nonEmptyTrimmed = z.string().trim().min(1);

const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().url().optional(),
);

const optionalEmail = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().email().optional(),
);

const ga4MeasurementIdSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .regex(/^G-[A-Z0-9]{6,16}$/, "Must be a valid GA4 Measurement ID (G-XXXXXXXXXX).")
    .optional(),
);

const adsenseClientIdSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .regex(
      /^ca-pub-\d{10,20}$/,
      "Must be a valid Google AdSense Publisher ID (ca-pub-XXXXXXXXXXXXXXXX).",
    )
    .optional(),
);

const googleAdsIdSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .regex(/^AW-\d{6,16}$/, "Must be a valid Google Ads ID (AW-XXXXXXXXXX).")
    .optional(),
);

const metaPixelIdSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .regex(/^\d{8,22}$/, "Must be a numeric Meta Pixel dataset ID.")
    .optional(),
);

const booleanStringSchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

/**
 * Strict schema for client-safe public environment variables.
 */
export const strictPublicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().trim().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().trim().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: nonEmptyTrimmed.min(20),
  NEXT_PUBLIC_GA4_MEASUREMENT_ID: ga4MeasurementIdSchema,
  NEXT_PUBLIC_ADSENSE_CLIENT_ID: adsenseClientIdSchema,
  NEXT_PUBLIC_GOOGLE_ADS_ID: googleAdsIdSchema,
  NEXT_PUBLIC_META_PIXEL_ID: metaPixelIdSchema,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalNonEmpty,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: optionalNonEmpty,
  NEXT_PUBLIC_SENTRY_DSN: optionalUrl,
});

/**
 * Boot-safe schema used when optional integrations are not yet configured in local/CI builds.
 * Any value that IS supplied is still strictly validated.
 */
export const bootPublicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().url().default("http://localhost:3000"),
  ),
  NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalNonEmpty,
  NEXT_PUBLIC_GA4_MEASUREMENT_ID: ga4MeasurementIdSchema,
  NEXT_PUBLIC_ADSENSE_CLIENT_ID: adsenseClientIdSchema,
  NEXT_PUBLIC_GOOGLE_ADS_ID: googleAdsIdSchema,
  NEXT_PUBLIC_META_PIXEL_ID: metaPixelIdSchema,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalNonEmpty,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: optionalNonEmpty,
  NEXT_PUBLIC_SENTRY_DSN: optionalUrl,
});

/**
 * Strict schema for full production server environment validation.
 */
export const strictServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SERVICE_ROLE_KEY: nonEmptyTrimmed.min(20),
  FLIPKART_AFFILIATE_ID: nonEmptyTrimmed,
  FLIPKART_AFFILIATE_TOKEN: nonEmptyTrimmed,
  SMTP_HOST: nonEmptyTrimmed,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_SECURE: booleanStringSchema,
  SMTP_USER: nonEmptyTrimmed,
  SMTP_PASS: nonEmptyTrimmed,
  SMTP_FROM_EMAIL: z.string().trim().email(),
  SMTP_FROM_NAME: nonEmptyTrimmed,
  SMS_PROVIDER: z.enum(["twilio", "msg91", "aws-sns", "disabled"]),
  SMS_API_KEY: optionalNonEmpty,
  SMS_API_SECRET: optionalNonEmpty,
  SMS_SENDER_ID: optionalNonEmpty,
  CRON_SECRET: nonEmptyTrimmed.min(32),
  TURNSTILE_SECRET_KEY: optionalNonEmpty,
  AUTH_CHALLENGE_SECRET: optionalNonEmpty,
  SENTRY_DSN: optionalUrl,
  SENTRY_ENVIRONMENT: optionalNonEmpty,
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0.1),
  MAINTENANCE_MODE: booleanStringSchema.default(false),
});

/**
 * Boot-safe schema for server runtime inspection before every integration is provisioned.
 * Any value that IS supplied must still pass structural validation.
 */
export const bootServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SERVICE_ROLE_KEY: optionalNonEmpty,
  FLIPKART_AFFILIATE_ID: optionalNonEmpty,
  FLIPKART_AFFILIATE_TOKEN: optionalNonEmpty,
  SMTP_HOST: optionalNonEmpty,
  SMTP_PORT: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.coerce.number().int().min(1).max(65535).optional(),
  ),
  SMTP_SECURE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    booleanStringSchema.optional(),
  ),
  SMTP_USER: optionalNonEmpty,
  SMTP_PASS: optionalNonEmpty,
  SMTP_FROM_EMAIL: optionalEmail,
  SMTP_FROM_NAME: optionalNonEmpty,
  SMS_PROVIDER: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.enum(["twilio", "msg91", "aws-sns", "disabled"]).default("disabled"),
  ),
  SMS_API_KEY: optionalNonEmpty,
  SMS_API_SECRET: optionalNonEmpty,
  SMS_SENDER_ID: optionalNonEmpty,
  CRON_SECRET: optionalNonEmpty,
  TURNSTILE_SECRET_KEY: optionalNonEmpty,
  AUTH_CHALLENGE_SECRET: optionalNonEmpty,
  SENTRY_DSN: optionalUrl,
  SENTRY_ENVIRONMENT: optionalNonEmpty,
  SENTRY_TRACES_SAMPLE_RATE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.coerce.number().min(0).max(1).default(0.1),
  ),
  MAINTENANCE_MODE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    booleanStringSchema.default(false),
  ),
});

export type StrictPublicEnv = z.infer<typeof strictPublicEnvSchema>;
export type BootPublicEnv = z.infer<typeof bootPublicEnvSchema>;
export type StrictServerEnv = z.infer<typeof strictServerEnvSchema>;
export type BootServerEnv = z.infer<typeof bootServerEnvSchema>;
