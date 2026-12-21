import { describe, expect, it } from "vitest";
import { parsePublicEnv, validateStrictPublicEnv } from "@/config/env.public";
import { parseServerEnv, validateStrictServerEnv } from "@/config/env.server";
import { ConfigurationError } from "@/utils/errors";

describe("Environment validation", () => {
  it("parses boot public env with safe default site URL", () => {
    const parsed = parsePublicEnv({});
    expect(parsed.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
    expect(parsed.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
    expect(parsed.NEXT_PUBLIC_GA4_MEASUREMENT_ID).toBeUndefined();
  });

  it("rejects malformed NEXT_PUBLIC_GA4_MEASUREMENT_ID even in boot mode", () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SITE_URL: "https://dapperdrop.online",
        NEXT_PUBLIC_GA4_MEASUREMENT_ID: "INVALID-ID",
      }),
    ).toThrow(ConfigurationError);
  });

  it("validates strict public env when all required variables are provided", () => {
    const parsed = validateStrictPublicEnv({
      NEXT_PUBLIC_SITE_URL: "https://dapperdrop.online",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-placeholder-minimum-20-chars",
      NEXT_PUBLIC_GA4_MEASUREMENT_ID: "G-DAPPER1234",
    });

    expect(parsed.NEXT_PUBLIC_SITE_URL).toBe("https://dapperdrop.online");
    expect(parsed.NEXT_PUBLIC_GA4_MEASUREMENT_ID).toBe("G-DAPPER1234");
  });

  it("rejects strict server env when CRON_SECRET is too short", () => {
    expect(() =>
      validateStrictServerEnv({
        NODE_ENV: "production",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-key-with-at-least-twenty-chars",
        FLIPKART_AFFILIATE_ID: "aff-id",
        FLIPKART_AFFILIATE_TOKEN: "aff-token",
        SMTP_HOST: "smtp.example.com",
        SMTP_PORT: "587",
        SMTP_SECURE: "false",
        SMTP_USER: "mailer",
        SMTP_PASS: "super-secret-smtp-password",
        SMTP_FROM_EMAIL: "no-reply@dapperdrop.online",
        SMTP_FROM_NAME: "Dapper Drop",
        SMS_PROVIDER: "disabled",
        CRON_SECRET: "too-short",
      }),
    ).toThrow(ConfigurationError);
  });

  it("coerces SMTP_PORT and SMTP_SECURE cleanly in boot server env", () => {
    const parsed = parseServerEnv({
      NODE_ENV: "test",
      SMTP_PORT: "465",
      SMTP_SECURE: "true",
      SMS_PROVIDER: "twilio",
    });

    expect(parsed.SMTP_PORT).toBe(465);
    expect(parsed.SMTP_SECURE).toBe(true);
    expect(parsed.SMS_PROVIDER).toBe("twilio");
  });
});
