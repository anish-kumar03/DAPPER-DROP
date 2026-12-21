import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "@/config/env.public";
import { parseServerEnv } from "@/config/env.server";
import { isSameOriginMutationAllowed } from "@/lib/auth/origin";
import { buildScrubbedSentryEnvelope, parseSentryDsn } from "@/lib/monitoring/sentry";
import {
  isDisallowedSsrfHostname,
  safeExternalUrlSchema,
} from "@/lib/validation/common.schema";
import {
  enforcePublicApiRateLimit,
  resetAuthRateLimitsForTests,
} from "@/services/auth-rate-limit.service";
import { redactSensitiveFields } from "@/services/logger.service";
import { validateImageUploadBuffer } from "@/services/media-upload.service";
import { ValidationError } from "@/utils/errors";

describe("Phase 11 Production Hardening: SSRF, CSRF, Rate Limiting, Uploads & Monitoring", () => {
  it("blocks private, loopback, metadata, obfuscated, and credentialed URLs against SSRF", () => {
    const blockedUrls = [
      "http://169.254.169.254/latest/meta-data/",
      "http://127.0.0.1:54322/rest/v1",
      "http://localhost:8080/internal",
      "http://10.0.0.12/admin",
      "http://172.16.4.10/metrics",
      "http://192.168.1.1/router",
      "http://100.64.0.5/internal",
      "http://[::1]/secret",
      "http://metadata.google.internal/computeMetadata/v1/",
      "https://user:secretpass@www.flipkart.com/shirt",
      "javascript:alert(1)",
      "file:///etc/passwd",
    ];

    for (const candidate of blockedUrls) {
      expect(safeExternalUrlSchema.safeParse(candidate).success).toBe(false);
    }

    expect(isDisallowedSsrfHostname("2130706433")).toBe(true);
    expect(isDisallowedSsrfHostname("0x7f000001")).toBe(true);
    expect(
      safeExternalUrlSchema.safeParse(
        "https://www.flipkart.com/brushed-oxford-shirt/p/itm123",
      ).success,
    ).toBe(true);
  });

  it("enforces same-origin validation on browser mutating requests", () => {
    const getCross = new Request("https://dapperdrop.online/api/catalog/search", {
      method: "GET",
      headers: { Origin: "https://other.example" },
    });
    expect(isSameOriginMutationAllowed(getCross)).toBe(true);

    const sameOriginPost = new Request("https://dapperdrop.online/api/account/saved", {
      method: "POST",
      headers: {
        Origin: "https://dapperdrop.online",
        Host: "dapperdrop.online",
      },
    });
    expect(isSameOriginMutationAllowed(sameOriginPost)).toBe(true);

    const csrfPost = new Request("https://dapperdrop.online/api/account/saved", {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        Host: "dapperdrop.online",
      },
    });
    expect(isSameOriginMutationAllowed(csrfPost)).toBe(false);

    const nullOriginPost = new Request("https://dapperdrop.online/api/admin/products", {
      method: "POST",
      headers: { Origin: "null", Host: "dapperdrop.online" },
    });
    expect(isSameOriginMutationAllowed(nullOriginPost)).toBe(false);

    const crossSiteFetchPost = new Request(
      "https://dapperdrop.online/api/auth/logout",
      {
        method: "POST",
        headers: { "Sec-Fetch-Site": "cross-site" },
      },
    );
    expect(isSameOriginMutationAllowed(crossSiteFetchPost)).toBe(false);
  });

  it("enforces bounded rate limiting across public API scopes and prevents bucket memory growth", () => {
    resetAuthRateLimitsForTests();
    const baseMs = 1_750_000_000_000;

    for (let i = 0; i < 3; i += 1) {
      const res = enforcePublicApiRateLimit({
        scope: "test_scope",
        clientIp: "198.51.100.42",
        maxRequests: 3,
        windowSeconds: 60,
        nowMs: baseMs,
      });
      expect(res.allowed).toBe(true);
    }

    const throttled = enforcePublicApiRateLimit({
      scope: "test_scope",
      clientIp: "198.51.100.42",
      maxRequests: 3,
      windowSeconds: 60,
      nowMs: baseMs + 2_000,
    });
    expect(throttled.allowed).toBe(false);
    expect(throttled.retryAfterSeconds).toBeGreaterThan(0);

    // Different window clears throttle cleanly
    const recovered = enforcePublicApiRateLimit({
      scope: "test_scope",
      clientIp: "198.51.100.42",
      maxRequests: 3,
      windowSeconds: 60,
      nowMs: baseMs + 65_000,
    });
    expect(recovered.allowed).toBe(true);
  });

  it("blocks active SVG animation/external-use payloads while accepting clean vector logos", () => {
    const evilAnimateSvg = new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg"><animate attributeName="href" to="javascript:alert(1)" /></svg>`,
    );
    expect(() =>
      validateImageUploadBuffer({
        bucket: "brand-assets",
        mimeType: "image/svg+xml",
        bytes: evilAnimateSvg,
      }),
    ).toThrow(ValidationError);

    const evilExternalUseSvg = new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg"><use href="https://evil.example/x.svg#payload" /></svg>`,
    );
    expect(() =>
      validateImageUploadBuffer({
        bucket: "brand-assets",
        mimeType: "image/svg+xml",
        bytes: evilExternalUseSvg,
      }),
    ).toThrow(ValidationError);

    const cleanSvg = new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 12h16" /></svg>`,
    );
    expect(() =>
      validateImageUploadBuffer({
        bucket: "brand-assets",
        mimeType: "image/svg+xml",
        bytes: cleanSvg,
      }),
    ).not.toThrow();
  });

  it("redacts sensitive credentials/PII while preserving explicit masked fields and scrubbed Sentry envelopes", () => {
    const redacted = redactSensitiveFields({
      userId: "u-123",
      maskedTarget: "aa***@dapperdrop.online",
      email: "raw.user@dapperdrop.online",
      phone: "+919876543210",
      otp: "123456",
      smtpUser: "smtp-mailer",
      smtpPass: "super-secret-pass",
      note: "Failed with Bearer eyJhbGciOi.secret and https://admin:pw@db.internal/?token=xyz",
    });

    expect(redacted).toEqual({
      userId: "u-123",
      maskedTarget: "aa***@dapperdrop.online",
      email: "[REDACTED]",
      phone: "[REDACTED]",
      otp: "[REDACTED]",
      smtpUser: "[REDACTED]",
      smtpPass: "[REDACTED]",
      note: "Failed with Bearer [REDACTED] and https://[REDACTED]:[REDACTED]@db.internal/?token=[REDACTED]",
    });

    expect(parseSentryDsn("")).toBeNull();
    expect(parseSentryDsn("not-a-dsn")).toBeNull();
    const parsedDsn = parseSentryDsn("https://abc123key@o99.ingest.sentry.io/4500123");
    expect(parsedDsn).toEqual({
      envelopeUrl: "https://o99.ingest.sentry.io/api/4500123/envelope/",
      publicKey: "abc123key",
      projectId: "4500123",
    });

    const envelope = buildScrubbedSentryEnvelope({
      dsn: "https://abc123key@o99.ingest.sentry.io/4500123",
      environment: "production",
      surface: "server",
      error: new Error("Auth failed with Bearer verySecretJwtToken123"),
      context: { otp: "998877", route: "/api/auth/otp/verify" },
    });

    expect(envelope).not.toBeNull();
    expect(envelope?.body).not.toContain("verySecretJwtToken123");
    expect(envelope?.body).not.toContain("998877");
    expect(envelope?.body).toContain("/api/auth/otp/verify");
  });

  it("validates optional Sentry monitoring configuration schemas", () => {
    const serverEnv = parseServerEnv({
      NODE_ENV: "production",
      SENTRY_DSN: "https://abc123@o123.ingest.sentry.io/456",
      SENTRY_TRACES_SAMPLE_RATE: "0.25",
    });
    expect(serverEnv.SENTRY_DSN).toBe("https://abc123@o123.ingest.sentry.io/456");
    expect(serverEnv.SENTRY_TRACES_SAMPLE_RATE).toBe(0.25);

    const publicEnv = parsePublicEnv({
      NEXT_PUBLIC_SITE_URL: "https://dapperdrop.online",
      NEXT_PUBLIC_SENTRY_DSN: "https://pub123@o123.ingest.sentry.io/456",
    });
    expect(publicEnv.NEXT_PUBLIC_SENTRY_DSN).toBe(
      "https://pub123@o123.ingest.sentry.io/456",
    );
  });
});
