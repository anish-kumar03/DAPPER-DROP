import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { canAssignTargetRole } from "@/lib/auth/roles";
import type { Database } from "@/lib/db/types";

interface LocalSupabaseStatus {
  API_URL: string;
  ANON_KEY: string;
  SERVICE_ROLE_KEY: string;
  MAILPIT_URL?: string;
}

interface MailpitSummary {
  ID: string;
  To: { Address: string }[];
}

interface MailpitListResponse {
  messages: MailpitSummary[];
}

interface MailpitDetailResponse {
  HTML?: string;
  Text?: string;
}

function getLocalSupabaseConfig(): LocalSupabaseStatus {
  const raw = execSync("npx supabase status --output json", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(raw) as LocalSupabaseStatus;
}

function createAuthTestClient(url: string, key: string): SupabaseClient<Database> {
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function fetchOtpFromMailpit(
  mailpitUrl: string,
  recipientEmail: string,
): Promise<string> {
  const normalizedTarget = recipientEmail.toLowerCase();

  for (let attempt = 0; attempt < 15; attempt += 1) {
    const listRes = await fetch(`${mailpitUrl}/api/v1/messages`);
    if (listRes.ok) {
      const listJson = (await listRes.json()) as MailpitListResponse;
      const match = (listJson.messages ?? []).find((msg) =>
        (msg.To ?? []).some((to) => to.Address?.toLowerCase() === normalizedTarget),
      );
      if (match) {
        const detailRes = await fetch(`${mailpitUrl}/api/v1/message/${match.ID}`);
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as MailpitDetailResponse;
          const body = `${detail.Text ?? ""}\n${detail.HTML ?? ""}`;
          const otpMatch = body.match(/\b(\d{6})\b/);
          if (otpMatch?.[1]) {
            return otpMatch[1];
          }
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  throw new Error(`Timed out waiting for OTP email in Mailpit for ${recipientEmail}`);
}

describe("Live Supabase Passwordless Auth (Email OTP, +91 SMS OTP, Identity Sync, RBAC)", () => {
  let apiUrl = "";
  let anonKey = "";
  let mailpitUrl = "http://127.0.0.1:54324";
  let serviceClient: SupabaseClient<Database>;
  const createdUserIds: string[] = [];

  beforeAll(() => {
    const status = getLocalSupabaseConfig();
    apiUrl = status.API_URL;
    anonKey = status.ANON_KEY;
    mailpitUrl = status.MAILPIT_URL ?? "http://127.0.0.1:54324";
    serviceClient = createAuthTestClient(apiUrl, status.SERVICE_ROLE_KEY);
  });

  afterAll(async () => {
    for (const userId of createdUserIds) {
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });

  it("completes Email OTP sign-up/login, rejects invalid/reused OTPs, and syncs profile + USER role", async () => {
    const testEmail = `otp-email-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@dapperdrop.test`;
    const authClient = createAuthTestClient(apiUrl, anonKey);

    const sendRes = await authClient.auth.signInWithOtp({
      email: testEmail,
      options: {
        shouldCreateUser: true,
        data: { full_name: "Aarav OTP Tester" },
      },
    });
    expect(sendRes.error).toBeNull();

    const otpCode = await fetchOtpFromMailpit(mailpitUrl, testEmail);
    expect(otpCode).toMatch(/^\d{6}$/);

    // Invalid OTP must fail cleanly
    const wrongOtp = otpCode === "000000" ? "999999" : "000000";
    const invalidRes = await authClient.auth.verifyOtp({
      email: testEmail,
      token: wrongOtp,
      type: "email",
    });
    expect(invalidRes.error).not.toBeNull();

    // Valid OTP creates verified session & syncs profiles + USER role
    const verifyRes = await authClient.auth.verifyOtp({
      email: testEmail,
      token: otpCode,
      type: "email",
    });
    expect(verifyRes.error).toBeNull();
    expect(verifyRes.data.user).not.toBeNull();
    expect(verifyRes.data.session).not.toBeNull();

    const userId = verifyRes.data.user?.id ?? "";
    createdUserIds.push(userId);

    // Consumed OTP cannot be reused (behaves as expired/invalid)
    const reuseClient = createAuthTestClient(apiUrl, anonKey);
    const replayRes = await reuseClient.auth.verifyOtp({
      email: testEmail,
      token: otpCode,
      type: "email",
    });
    expect(replayRes.error).not.toBeNull();

    const profileRes = await authClient
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    expect(profileRes.error).toBeNull();
    expect(profileRes.data?.email).toBe(testEmail);
    expect(profileRes.data?.full_name).toBe("Aarav OTP Tester");
    expect(profileRes.data?.email_verified_at).not.toBeNull();

    const rolesRes = await authClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    expect(rolesRes.error).toBeNull();
    expect(rolesRes.data?.map((r) => r.role)).toEqual(["USER"]);

    // Session refresh & sign-out persistence checks
    const refreshed = await authClient.auth.refreshSession();
    expect(refreshed.error).toBeNull();
    expect(refreshed.data.session?.access_token).toBeTruthy();

    const signedOut = await authClient.auth.signOut();
    expect(signedOut.error).toBeNull();

    const afterSignOut = await authClient.auth.getUser();
    expect(afterSignOut.data.user).toBeNull();
  });

  it("authenticates Indian +91 Mobile OTP and syncs E.164 phone_e164 into profiles", async () => {
    const testPhone = "+919876543210";
    // Clean any leftover test phone user first
    const existingList = await serviceClient.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    for (const user of existingList.data.users) {
      if (user.phone === "919876543210" || user.phone === testPhone) {
        await serviceClient.auth.admin.deleteUser(user.id);
      }
    }

    const mobileClient = createAuthTestClient(apiUrl, anonKey);
    const sendSms = await mobileClient.auth.signInWithOtp({
      phone: testPhone,
      options: {
        shouldCreateUser: true,
        data: { full_name: "Rohan Mobile" },
      },
    });
    expect(sendSms.error).toBeNull();

    // Wrong SMS OTP must fail
    const badVerify = await mobileClient.auth.verifyOtp({
      phone: testPhone,
      token: "000000",
      type: "sms",
    });
    expect(badVerify.error).not.toBeNull();

    // Configured GoTrue test_otp for 919876543210 verifies cleanly
    const goodVerify = await mobileClient.auth.verifyOtp({
      phone: testPhone,
      token: "123456",
      type: "sms",
    });
    expect(goodVerify.error).toBeNull();
    expect(goodVerify.data.user).not.toBeNull();

    const userId = goodVerify.data.user?.id ?? "";
    createdUserIds.push(userId);

    const profileRes = await mobileClient
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    expect(profileRes.error).toBeNull();
    expect(profileRes.data?.phone_e164).toBe("+919876543210");
    expect(profileRes.data?.phone_verified_at).not.toBeNull();
    expect(profileRes.data?.full_name).toBe("Rohan Mobile");
  });

  it("prevents duplicate verified identities across auth and enforces USER/ADMIN/SUPER_ADMIN boundaries", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const primaryEmail = `primary-${suffix}@dapperdrop.test`;
    const secondaryEmail = `secondary-${suffix}@dapperdrop.test`;
    const password = "TestPassword!234";

    const userARes = await serviceClient.auth.admin.createUser({
      email: primaryEmail,
      password,
      email_confirm: true,
    });
    const userBRes = await serviceClient.auth.admin.createUser({
      email: secondaryEmail,
      password,
      email_confirm: true,
    });
    if (!userARes.data.user || !userBRes.data.user) {
      throw new Error("Failed to seed identity users");
    }

    const userAId = userARes.data.user.id;
    const userBId = userBRes.data.user.id;
    createdUserIds.push(userAId, userBId);

    const clientB = createAuthTestClient(apiUrl, anonKey);
    await clientB.auth.signInWithPassword({ email: secondaryEmail, password });

    // User B cannot attach User A's verified email without creating conflict
    const duplicateUpdate = await clientB.auth.updateUser({ email: primaryEmail });
    expect(duplicateUpdate.error).not.toBeNull();

    // User B cannot self-modify privileged identity fields directly in profiles
    const directEmailTamper = await clientB
      .from("profiles")
      .update({ email: primaryEmail })
      .eq("id", userBId);
    expect(directEmailTamper.error).not.toBeNull();

    // Account deletion workflow: user creates PENDING request, cannot self-approve, can cancel
    const delInsert = await clientB
      .from("account_deletion_requests")
      .insert({ user_id: userBId, reason: "Testing flow", status: "PENDING" })
      .select("*")
      .single();
    expect(delInsert.error).toBeNull();
    const requestId = delInsert.data?.id ?? "";

    const profileAfterReq = await clientB
      .from("profiles")
      .select("deletion_requested_at")
      .eq("id", userBId)
      .single();
    expect(profileAfterReq.data?.deletion_requested_at).not.toBeNull();

    const selfApprove = await clientB
      .from("account_deletion_requests")
      .update({ status: "APPROVED" })
      .eq("id", requestId);
    expect(selfApprove.error).not.toBeNull();

    const cancelReq = await clientB
      .from("account_deletion_requests")
      .update({ status: "CANCELLED" })
      .eq("id", requestId)
      .select("*")
      .single();
    expect(cancelReq.error).toBeNull();
    expect(cancelReq.data?.status).toBe("CANCELLED");

    // Privilege matrix: USER vs ADMIN vs SUPER_ADMIN
    const roleEscalation = await clientB
      .from("user_roles")
      .insert({ user_id: userBId, role: "SUPER_ADMIN" });
    expect(roleEscalation.error).not.toBeNull();
    expect(canAssignTargetRole(["ADMIN"], "ADMIN")).toBe(false);
    expect(canAssignTargetRole(["SUPER_ADMIN"], "ADMIN")).toBe(true);
  });
});
