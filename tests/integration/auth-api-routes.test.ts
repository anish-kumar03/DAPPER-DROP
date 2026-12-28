import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetAuthRateLimitsForTests } from "@/services/auth-rate-limit.service";
import {
  issueAuthChallengeToken,
  resetCaptchaChallengesForTests,
} from "@/services/captcha.service";
import { ForbiddenError, UnauthorizedError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  requireAuthApiContext: vi.fn(),
  requireAdminApiContext: vi.fn(),
  requireSuperAdminApiContext: vi.fn(),
  getOptionalAuthContext: vi.fn(),
  syncVerifiedAuthUserToProfile: vi.fn(),
}));

const mockSupabaseServer = vi.hoisted(() => ({
  isSupabaseAuthConfigured: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);

import { POST as deleteRequestPost } from "@/app/api/account/delete-request/route";
import { PATCH as profilePatch } from "@/app/api/account/profile/route";
import { POST as adminRolesPost } from "@/app/api/admin/roles/route";
import { GET as challengeGet } from "@/app/api/auth/challenge/route";
import { POST as otpSendPost } from "@/app/api/auth/otp/send/route";
import { POST as otpVerifyPost } from "@/app/api/auth/otp/verify/route";
import { GET as authCallbackGet } from "@/app/auth/callback/route";

describe("Phase 04 Auth & Protected API Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAuthRateLimitsForTests();
    resetCaptchaChallengesForTests();
  });

  it("rejects unauthenticated requests to /api/account/profile and /api/account/delete-request", async () => {
    mockAuthSession.requireAuthApiContext.mockRejectedValue(
      new UnauthorizedError("Authentication is required."),
    );

    const profileRes = await profilePatch(
      new Request("http://localhost:3000/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "Aarav" }),
      }),
    );
    expect(profileRes.status).toBe(401);

    const delRes = await deleteRequestPost(
      new Request("http://localhost:3000/api/account/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationText: "DELETE MY ACCOUNT" }),
      }),
    );
    expect(delRes.status).toBe(401);
  });

  it("enforces fail-closed 401/403 RBAC on /api/admin/roles", async () => {
    mockAuthSession.requireSuperAdminApiContext.mockRejectedValueOnce(
      new UnauthorizedError("Authentication is required."),
    );
    const anonRes = await adminRolesPost(
      new Request("http://localhost:3000/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: "00000000-0000-4000-8000-000000000001",
          role: "ADMIN",
        }),
      }),
    );
    expect(anonRes.status).toBe(401);

    mockAuthSession.requireSuperAdminApiContext.mockRejectedValueOnce(
      new ForbiddenError("SUPER_ADMIN privileges are required for this action."),
    );
    const nonSuperAdminRes = await adminRolesPost(
      new Request("http://localhost:3000/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: "00000000-0000-4000-8000-000000000001",
          role: "ADMIN",
        }),
      }),
    );
    expect(nonSuperAdminRes.status).toBe(403);
  });

  it("enforces abuse challenge validation and rate limiting on /api/auth/otp/send", async () => {
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    const signInWithOtp = vi.fn().mockResolvedValue({ data: {}, error: null });
    mockSupabaseServer.createSupabaseServerClient.mockResolvedValue({
      auth: { signInWithOtp },
    });

    // Missing challenge returns 400 validation error
    const missingChallenge = await otpSendPost(
      new Request("http://localhost:3000/api/auth/otp/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "user-agent": "VitestClient",
        },
        body: JSON.stringify({
          channel: "email",
          intent: "login",
          email: "shopper@example.com",
        }),
      }),
    );
    expect(missingChallenge.status).toBe(400);

    // Issue challenge token via route and submit valid +91 phone OTP
    const challengeRes = await challengeGet(
      new Request("http://localhost:3000/api/auth/challenge", {
        headers: { "user-agent": "VitestClient" },
      }),
    );
    expect(challengeRes.status).toBe(200);
    const challengeBody = (await challengeRes.json()) as { challengeToken?: string };
    expect(challengeBody.challengeToken).toBeDefined();

    const firstSend = await otpSendPost(
      new Request("http://localhost:3000/api/auth/otp/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "user-agent": "VitestClient",
        },
        body: JSON.stringify({
          channel: "phone",
          intent: "login",
          phone: "9876543210",
          challengeToken: challengeBody.challengeToken,
        }),
      }),
    );
    expect(firstSend.status).toBe(200);
    expect(signInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "+919876543210" }),
    );

    // Second immediate send hits 429 cooldown rate limit
    const secondChallenge = issueAuthChallengeToken({
      clientIp: "local",
      userAgent: "VitestClient",
    });
    const cooldownHit = await otpSendPost(
      new Request("http://localhost:3000/api/auth/otp/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "user-agent": "VitestClient",
        },
        body: JSON.stringify({
          channel: "phone",
          intent: "login",
          phone: "+91 98765 43210",
          challengeToken: secondChallenge.token,
        }),
      }),
    );
    expect(cooldownHit.status).toBe(429);
    expect(cooldownHit.headers.get("Retry-After")).toBeTruthy();
  });

  it("rejects mismatched otpType/channel and missing sessions in /api/auth/otp/verify", async () => {
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    const verifyOtp = vi.fn();
    mockSupabaseServer.createSupabaseServerClient.mockResolvedValue({
      auth: { verifyOtp },
    });

    const mismatched = await otpVerifyPost(
      new Request("http://localhost:3000/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "email",
          otpType: "sms",
          email: "shopper@example.com",
          token: "123456",
        }),
      }),
    );
    expect(mismatched.status).toBe(400);
    expect(verifyOtp).not.toHaveBeenCalled();

    verifyOtp.mockResolvedValueOnce({
      data: { user: { id: "user-1", email: "shopper@example.com" }, session: null },
      error: null,
    });
    const noSession = await otpVerifyPost(
      new Request("http://localhost:3000/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "email",
          otpType: "email",
          email: "shopper@example.com",
          token: "123456",
        }),
      }),
    );
    expect(noSession.status).toBe(401);
    expect(mockAuthSession.syncVerifiedAuthUserToProfile).not.toHaveBeenCalled();
  });

  it("rejects ambiguous or unverified /auth/callback payloads without syncing profiles", async () => {
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    const exchangeCodeForSession = vi.fn();
    const verifyOtp = vi.fn();
    mockSupabaseServer.createSupabaseServerClient.mockResolvedValue({
      auth: { exchangeCodeForSession, verifyOtp },
    });

    // Both code and token_hash present -> rejected
    const bothRes = await authCallbackGet(
      new Request(
        "http://localhost:3000/auth/callback?code=pkce_code_12345&token_hash=0123456789abcdef1234&type=email",
      ),
    );
    expect(bothRes.status).toBe(307);
    expect(bothRes.headers.get("location")).toContain("error=missing_token");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(mockAuthSession.syncVerifiedAuthUserToProfile).not.toHaveBeenCalled();

    // Missing session on PKCE exchange -> rejected
    exchangeCodeForSession.mockResolvedValueOnce({
      data: { user: { id: "user-2" }, session: null },
      error: null,
    });
    const missingSessionRes = await authCallbackGet(
      new Request("http://localhost:3000/auth/callback?code=pkce_code_12345"),
    );
    expect(missingSessionRes.status).toBe(307);
    expect(missingSessionRes.headers.get("location")).toContain(
      "error=verification_failed",
    );
    expect(mockAuthSession.syncVerifiedAuthUserToProfile).not.toHaveBeenCalled();
  });
});
