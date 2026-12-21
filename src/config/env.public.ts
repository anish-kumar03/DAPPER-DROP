import {
  bootPublicEnvSchema,
  strictPublicEnvSchema,
  type BootPublicEnv,
  type StrictPublicEnv,
} from "@/lib/validation/env.schema";
import { ConfigurationError } from "@/utils/errors";

function readRawPublicEnv(): Record<string, string | undefined> {
  // Explicit dot-notation property reads allow Next.js to inline NEXT_PUBLIC_*
  // values cleanly in client bundles.
  return {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_GA4_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
    NEXT_PUBLIC_ADSENSE_CLIENT_ID: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID,
    NEXT_PUBLIC_GOOGLE_ADS_ID: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID,
    NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  };
}

export function parsePublicEnv(input: Record<string, unknown>): BootPublicEnv {
  const result = bootPublicEnvSchema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  throw new ConfigurationError(
    "Invalid public environment configuration.",
    result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  );
}

export function validateStrictPublicEnv(
  input: Record<string, unknown>,
): StrictPublicEnv {
  const result = strictPublicEnvSchema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  throw new ConfigurationError(
    "Missing or invalid required public environment configuration.",
    result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  );
}

export function getPublicEnv(): BootPublicEnv {
  return parsePublicEnv(readRawPublicEnv());
}

export function getRequiredPublicEnv(): StrictPublicEnv {
  return validateStrictPublicEnv(readRawPublicEnv());
}
