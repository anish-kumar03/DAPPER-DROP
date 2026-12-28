import { describe, expect, it } from "vitest";
import { sendOtpRequestSchema, verifyOtpRequestSchema } from "@/features/auth/schemas";
import {
  formatIndianPhoneDisplay,
  maskEmail,
  maskPhoneE164,
  normalizeIndianPhoneToE164,
} from "@/features/auth/utils/phone";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import {
  hardenAuthCookieOptions,
  resolveSecureAuthCookieFlag,
} from "@/lib/auth/cookies";
import { canAssignTargetRole, isAdminRole, isSuperAdminRole } from "@/lib/auth/roles";
import {
  enforceOtpSendRateLimits,
  enforceOtpVerifyRateLimits,
  resetAuthRateLimitsForTests,
} from "@/services/auth-rate-limit.service";
import {
  issueAuthChallengeToken,
  resetCaptchaChallengesForTests,
  verifySignedAuthChallengeToken,
} from "@/services/captcha.service";
import { redactSensitiveFields } from "@/services/logger.service";
import { ForbiddenError, ValidationError } from "@/utils/errors";

describe("Phase 04 Authentication security & formatting utilities", () => {
  it("normalizes Indian +91 mobile numbers to E.164 and rejects invalid numbers", () => {
    expect(normalizeIndianPhoneToE164("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhoneToE164("09876543210")).toBe("+919876543210");
    expect(normalizeIndianPhoneToE164("919876543210")).toBe("+919876543210");
    expect(normalizeIndianPhoneToE164("+91 98765-43210")).toBe("+919876543210");
    expect(formatIndianPhoneDisplay("+919876543210")).toBe("+91 98765 43210");
    expect(maskPhoneE164("+919876543210")).toBe("+91 ******3210");
    expect(maskEmail("aarav.sharma@dapperdrop.online")).toBe("aa***@dapperdrop.online");

    // Rejects invalid leading digits, non-Indian prefixes, and malformed inputs
    expect(normalizeIndianPhoneToE164("5876543210")).toBeNull();
    expect(normalizeIndianPhoneToE164("987654321")).toBeNull();
    expect(normalizeIndianPhoneToE164("+14155551234")).toBeNull();
    expect(normalizeIndianPhoneToE164("   ")).toBeNull();
  });

  it("validates OTP request schemas and sanitizes post-auth redirect URLs", () => {
    const validPhone = sendOtpRequestSchema.safeParse({
      channel: "phone",
      intent: "register",
      fullName: "Aarav Sharma",
      phone: "9876543210",
    });
    expect(validPhone.success).toBe(true);

    const invalidOtpLength = verifyOtpRequestSchema.safeParse({
      channel: "email",
      email: "user@example.com",
      token: "123",
    });
    expect(invalidOtpLength.success).toBe(false);

    expect(sanitizeRedirectPath("/account/saved")).toBe("/account/saved");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/account");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/account");
    expect(sanitizeRedirectPath("/\\attacker")).toBe("/account");
  });

  it("enforces HttpOnly, SameSite, and HTTPS-aware Secure auth cookies", () => {
    const httpLocal = resolveSecureAuthCookieFlag({
      requestUrl: "http://127.0.0.1:3000/account",
    });
    expect(httpLocal).toBe(false);

    const httpsProd = resolveSecureAuthCookieFlag({
      requestUrl: "https://dapperdrop.online/account",
    });
    expect(httpsProd).toBe(true);

    const hardened = hardenAuthCookieOptions({ maxAge: 0 }, true);
    expect(hardened).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 0,
    });
  });

  it("enforces OTP send cooldowns and verification attempt rate limits", () => {
    resetAuthRateLimitsForTests();
    const baseMs = 1_700_000_000_000;

    const first = enforceOtpSendRateLimits({
      targetKey: "email:user@dapperdrop.test",
      clientIp: "203.0.113.10",
      nowMs: baseMs,
    });
    expect(first.allowed).toBe(true);

    const immediateRetry = enforceOtpSendRateLimits({
      targetKey: "email:user@dapperdrop.test",
      clientIp: "203.0.113.10",
      nowMs: baseMs + 5_000,
    });
    expect(immediateRetry.allowed).toBe(false);
    expect(immediateRetry.retryAfterSeconds).toBeGreaterThan(0);

    // Verification attempts lock after 6 tries in window
    for (let i = 0; i < 6; i += 1) {
      expect(
        enforceOtpVerifyRateLimits({
          targetKey: "phone:+919876543210",
          clientIp: "203.0.113.10",
          nowMs: baseMs,
        }).allowed,
      ).toBe(true);
    }

    const locked = enforceOtpVerifyRateLimits({
      targetKey: "phone:+919876543210",
      clientIp: "203.0.113.10",
      nowMs: baseMs + 1_000,
    });
    expect(locked.allowed).toBe(false);
  });

  it("issues single-use signed anti-abuse challenges and rejects tampering/replay", () => {
    resetCaptchaChallengesForTests();
    const nowMs = 1_700_000_000_000;
    const issued = issueAuthChallengeToken({
      clientIp: "198.51.100.7",
      userAgent: "VitestAgent/1.0",
      nowMs,
    });

    verifySignedAuthChallengeToken({
      token: issued.token,
      clientIp: "198.51.100.7",
      userAgent: "VitestAgent/1.0",
      nowMs: nowMs + 1_000,
    });

    // Replaying a used challenge fails closed
    expect(() =>
      verifySignedAuthChallengeToken({
        token: issued.token,
        clientIp: "198.51.100.7",
        userAgent: "VitestAgent/1.0",
        nowMs: nowMs + 2_000,
      }),
    ).toThrow(ForbiddenError);

    // Missing or tampered token fails closed
    expect(() =>
      verifySignedAuthChallengeToken({
        token: undefined,
        clientIp: "198.51.100.7",
        userAgent: "VitestAgent/1.0",
        nowMs,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      verifySignedAuthChallengeToken({
        token: `${issued.token}tamper`,
        clientIp: "198.51.100.7",
        userAgent: "VitestAgent/1.0",
        nowMs,
      }),
    ).toThrow(ForbiddenError);
  });

  it("restricts role assignment strictly to SUPER_ADMIN and redacts OTP/session logs", () => {
    expect(isAdminRole(["USER"])).toBe(false);
    expect(isAdminRole(["ADMIN"])).toBe(true);
    expect(isSuperAdminRole(["ADMIN"])).toBe(false);
    expect(isSuperAdminRole(["SUPER_ADMIN"])).toBe(true);

    expect(canAssignTargetRole(["USER"], "ADMIN")).toBe(false);
    expect(canAssignTargetRole(["ADMIN"], "ADMIN")).toBe(false);
    expect(canAssignTargetRole(["SUPER_ADMIN"], "ADMIN")).toBe(true);

    const redacted = redactSensitiveFields({
      otp: "123456",
      verificationCode: "654321",
      challengeToken: "signed.token",
      cookie: "sb-access-token=secret",
      userId: "user-123",
    });
    expect(redacted).toEqual({
      otp: "[REDACTED]",
      verificationCode: "[REDACTED]",
      challengeToken: "[REDACTED]",
      cookie: "[REDACTED]",
      userId: "user-123",
    });
  });
});
