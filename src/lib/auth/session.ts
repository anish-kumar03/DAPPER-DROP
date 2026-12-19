import "server-only";

import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getServerEnv } from "@/config/env.server";
import { maskEmail, normalizeIndianPhoneToE164 } from "@/features/auth/utils/phone";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import {
  getHighestRoleLabel,
  isAdminRole,
  isSuperAdminRole,
  resolveEffectiveRoles,
  type DatabaseAppRole,
} from "@/lib/auth/roles";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import { roleRepository, userRepository } from "@/repositories";
import { logger } from "@/services/logger.service";
import { ForbiddenError, UnauthorizedError } from "@/utils/errors";

export interface AuthSessionContext {
  userId: string;
  email: string | null;
  phoneE164: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  status: string;
  deletionRequestedAt: string | null;
  lastSignInAt: string | null;
  roles: DatabaseAppRole[];
  highestRole: DatabaseAppRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

function readFullNameFromAuthMetadata(user: User): string | null {
  const raw: unknown = user.user_metadata?.full_name;
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 120) : null;
}

/**
 * Synchronizes verified Supabase Auth identity fields (`email`, E.164 `phone`,
 * confirmation timestamps, and default onboarding rows) into `public.profiles`.
 * Runs strictly on the server via service role when available.
 */
export async function syncVerifiedAuthUserToProfile(user: User): Promise<void> {
  if (!getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  const adminClient = createSupabaseAdminClient();
  const normalizedEmail = user.email ? user.email.trim().toLowerCase() : null;
  const normalizedPhone = user.phone ? normalizeIndianPhoneToE164(user.phone) : null;
  const metadataFullName = readFullNameFromAuthMetadata(user);

  const existingProfile = await adminClient
    .from("profiles")
    .select("id, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const resolvedFullName = existingProfile.data?.full_name ?? metadataFullName ?? null;

  const { error } = await adminClient.from("profiles").upsert(
    {
      id: user.id,
      email: normalizedEmail,
      phone_e164:
        normalizedPhone ??
        (user.phone && user.phone.startsWith("+")
          ? user.phone
          : user.phone
            ? `+${user.phone}`
            : null),
      full_name: resolvedFullName,
      email_verified_at: user.email_confirmed_at ?? null,
      phone_verified_at: user.phone_confirmed_at ?? null,
      last_sign_in_at: user.last_sign_in_at ?? new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    logger.warn("Failed to synchronize verified auth profile", {
      userId: user.id,
      emailMasked: normalizedEmail ? maskEmail(normalizedEmail) : undefined,
      code: error.code,
    });
    return;
  }

  await adminClient
    .from("user_roles")
    .upsert({ user_id: user.id, role: "USER" }, { onConflict: "user_id,role" });
}

async function resolveAuthSessionContextUncached(): Promise<AuthSessionContext | null> {
  // Opt into per-request dynamic rendering even when build-time env vars are unset
  // (e.g., standalone Docker builds under Next.js 16 cacheComponents).
  const cookieStore = await cookies();
  const hasSupabaseAuthCookie = cookieStore
    .getAll()
    .some(
      (cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"),
    );

  if (!hasSupabaseAuthCookie || !isSupabaseAuthConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  let profile = await userRepository.getOwnProfile(supabase, user.id);

  if (!profile) {
    await syncVerifiedAuthUserToProfile(user);
    profile = await userRepository.getOwnProfile(supabase, user.id);
  }

  if (profile && (profile.status === "SUSPENDED" || profile.status === "DELETED")) {
    logger.warn("Blocked session for non-active profile status", {
      userId: user.id,
      status: profile.status,
    });
    return null;
  }

  const roles = resolveEffectiveRoles(
    await roleRepository.listUserRoles(supabase, user.id),
  );

  const authPhoneNormalized = user.phone
    ? (normalizeIndianPhoneToE164(user.phone) ??
      (user.phone.startsWith("+") ? user.phone : `+${user.phone}`))
    : null;

  return {
    userId: user.id,
    email: profile?.email ?? (user.email ? user.email.trim().toLowerCase() : null),
    phoneE164: profile?.phone_e164 ?? authPhoneNormalized,
    emailVerifiedAt: profile?.email_verified_at ?? user.email_confirmed_at ?? null,
    phoneVerifiedAt: profile?.phone_verified_at ?? user.phone_confirmed_at ?? null,
    fullName: profile?.full_name ?? readFullNameFromAuthMetadata(user),
    avatarUrl: profile?.avatar_url ?? null,
    status: profile?.status ?? "ACTIVE",
    deletionRequestedAt: profile?.deletion_requested_at ?? null,
    lastSignInAt: profile?.last_sign_in_at ?? user.last_sign_in_at ?? null,
    roles,
    highestRole: getHighestRoleLabel(roles),
    isAdmin: isAdminRole(roles),
    isSuperAdmin: isSuperAdminRole(roles),
  };
}

/**
 * Memoized per-request session resolver for Server Components.
 * Always verifies the active user against Supabase Auth via `getUser()`.
 */
export const getOptionalAuthContext = cache(resolveAuthSessionContextUncached);

export async function requireAuthPageContext(
  nextPath = "/account",
): Promise<AuthSessionContext> {
  const session = await getOptionalAuthContext();
  if (!session) {
    const safeNext = sanitizeRedirectPath(nextPath, "/account");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }
  return session;
}

export async function requireAuthApiContext(): Promise<AuthSessionContext> {
  const session = await resolveAuthSessionContextUncached();
  if (!session) {
    throw new UnauthorizedError("Authentication is required.");
  }
  return session;
}

export async function requireAdminPageContext(): Promise<
  | { authorized: true; session: AuthSessionContext }
  | { authorized: false; session: AuthSessionContext }
> {
  const session = await requireAuthPageContext("/admin");
  if (!session.isAdmin) {
    return { authorized: false, session };
  }
  return { authorized: true, session };
}

export async function requireAdminApiContext(): Promise<AuthSessionContext> {
  const session = await requireAuthApiContext();
  if (!session.isAdmin) {
    throw new ForbiddenError("Administrator privileges are required.");
  }
  return session;
}

export async function requireSuperAdminApiContext(): Promise<AuthSessionContext> {
  const session = await requireAuthApiContext();
  if (!session.isSuperAdmin) {
    throw new ForbiddenError("SUPER_ADMIN privileges are required for this action.");
  }
  return session;
}
