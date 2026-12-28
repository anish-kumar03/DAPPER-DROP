import "server-only";

import { z } from "zod";
import {
  APP_ROLES,
  canAssignTargetRole,
  resolveEffectiveRoles,
  type DatabaseAppRole,
  type PrimaryAppRole,
} from "@/lib/auth/roles";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import type { Tables } from "@/lib/db/types";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { adminRepository } from "@/repositories";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";
import { ForbiddenError, ValidationError } from "@/utils/errors";

export type UserRoleRow = Tables<"user_roles">;

const assignRoleInputSchema = z.object({
  actorUserId: uuidSchema,
  targetUserId: uuidSchema,
  role: z.enum(APP_ROLES),
});

/**
 * Reads assigned roles for a user via the caller's RLS-scoped Supabase client.
 */
export async function listUserRoles(
  client: AppSupabaseClient,
  userId: string,
): Promise<DatabaseAppRole[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", validUserId);

  if (error) {
    throw mapDatabaseError(error, "listUserRoles");
  }

  return resolveEffectiveRoles((data ?? []).map((row) => row.role));
}

/**
 * Assigns a role to a target account. Restricted strictly to SUPER_ADMIN callers
 * and recorded in `admin_audit_logs`.
 */
export async function assignUserRoleBySuperAdmin(params: {
  actorUserId: string;
  actorRoles: readonly DatabaseAppRole[];
  targetUserId: string;
  role: PrimaryAppRole;
}): Promise<UserRoleRow> {
  const valid = parseWithSchema(assignRoleInputSchema, {
    actorUserId: params.actorUserId,
    targetUserId: params.targetUserId,
    role: params.role,
  });

  if (!canAssignTargetRole(params.actorRoles, valid.role)) {
    throw new ForbiddenError(
      "Only a SUPER_ADMIN may assign or elevate platform account roles.",
    );
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("user_roles")
    .upsert(
      {
        user_id: valid.targetUserId,
        role: valid.role,
        granted_by: valid.actorUserId,
      },
      { onConflict: "user_id,role" },
    )
    .select("*")
    .single();

  const row = unwrapData(data, error, "assignUserRoleBySuperAdmin");

  await adminRepository.recordAdminAuditLog(adminClient, {
    actorUserId: valid.actorUserId,
    action: "USER_ROLE_ASSIGNED",
    entityType: "user_roles",
    entityId: valid.targetUserId,
    payload: {
      role: valid.role,
    },
  });

  return row;
}

/**
 * Revokes an elevated role (`ADMIN` or `SUPER_ADMIN`). Restricted strictly to SUPER_ADMIN.
 */
export async function revokeUserRoleBySuperAdmin(params: {
  actorUserId: string;
  actorRoles: readonly DatabaseAppRole[];
  targetUserId: string;
  role: PrimaryAppRole;
}): Promise<void> {
  const valid = parseWithSchema(assignRoleInputSchema, {
    actorUserId: params.actorUserId,
    targetUserId: params.targetUserId,
    role: params.role,
  });

  if (!canAssignTargetRole(params.actorRoles, valid.role)) {
    throw new ForbiddenError("Only a SUPER_ADMIN may revoke platform account roles.");
  }

  if (valid.role === "USER") {
    throw new ValidationError("Baseline USER role cannot be revoked.");
  }

  if (valid.actorUserId === valid.targetUserId && valid.role === "SUPER_ADMIN") {
    throw new ValidationError(
      "Administrators cannot revoke their own SUPER_ADMIN privileges.",
    );
  }

  const adminClient = createSupabaseAdminClient();
  const { error } = await adminClient
    .from("user_roles")
    .delete()
    .eq("user_id", valid.targetUserId)
    .eq("role", valid.role);

  if (error) {
    throw mapDatabaseError(error, "revokeUserRoleBySuperAdmin");
  }

  await adminRepository.recordAdminAuditLog(adminClient, {
    actorUserId: valid.actorUserId,
    action: "USER_ROLE_REVOKED",
    entityType: "user_roles",
    entityId: valid.targetUserId,
    status: "SUCCEEDED",
    payload: {
      role: valid.role,
    },
  });
}

export interface LimitedAdminUserRecord {
  id: string;
  fullName: string | null;
  email: string | null;
  phoneE164: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  status: string;
  deletionRequestedAt: string | null;
  lastSignInAt: string | null;
  createdAt: string;
  roles: DatabaseAppRole[];
}

export async function listLimitedUsersAdmin(
  client: AppSupabaseClient,
  options?: { q?: string; page?: number; limit?: number },
): Promise<{ items: LimitedAdminUserRecord[]; total: number }> {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const page = Math.max(options?.page ?? 1, 1);
  const offset = (page - 1) * limit;

  let query = client
    .from("profiles")
    .select(
      "id, full_name, email, phone_e164, email_verified_at, phone_verified_at, status, deletion_requested_at, last_sign_in_at, created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (options?.q) {
    const cleanQ = options.q.trim().replace(/[%_]/g, "");
    if (cleanQ) {
      query = query.or(`full_name.ilike.%${cleanQ}%`);
    }
  }

  const { data: profiles, count, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "listLimitedUsersAdmin:profiles");
  }

  const ids = (profiles ?? []).map((p) => p.id);
  const rolesMap = new Map<string, DatabaseAppRole[]>();
  if (ids.length > 0) {
    const { data: roleRows, error: rolesError } = await client
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", ids);
    if (rolesError) {
      throw mapDatabaseError(rolesError, "listLimitedUsersAdmin:roles");
    }
    for (const row of roleRows ?? []) {
      const existing = rolesMap.get(row.user_id) ?? [];
      existing.push(row.role);
      rolesMap.set(row.user_id, existing);
    }
  }

  const items: LimitedAdminUserRecord[] = (profiles ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    phoneE164: p.phone_e164,
    emailVerified: Boolean(p.email_verified_at),
    phoneVerified: Boolean(p.phone_verified_at),
    status: p.status,
    deletionRequestedAt: p.deletion_requested_at,
    lastSignInAt: p.last_sign_in_at,
    createdAt: p.created_at,
    roles: resolveEffectiveRoles(rolesMap.get(p.id) ?? []),
  }));

  return {
    items,
    total: count ?? 0,
  };
}

export async function moderateUserStatusByAdmin(params: {
  actorUserId: string;
  actorIsSuperAdmin: boolean;
  targetUserId: string;
  status: "ACTIVE" | "SUSPENDED";
}): Promise<{ id: string; status: string }> {
  const validActorId = parseWithSchema(uuidSchema, params.actorUserId);
  const validTargetId = parseWithSchema(uuidSchema, params.targetUserId);

  if (validActorId === validTargetId) {
    throw new ValidationError("Administrators cannot suspend their own account.");
  }

  const adminClient = createSupabaseAdminClient();
  const { data: targetRolesRows } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", validTargetId);

  const targetRoles = (targetRolesRows ?? []).map((r) => r.role);
  if (targetRoles.includes("SUPER_ADMIN") && !params.actorIsSuperAdmin) {
    throw new ForbiddenError(
      "Only a SUPER_ADMIN may modify another SUPER_ADMIN account status.",
    );
  }

  const { data: beforeRow } = await adminClient
    .from("profiles")
    .select("status")
    .eq("id", validTargetId)
    .maybeSingle();

  const { data, error } = await adminClient
    .from("profiles")
    .update({ status: params.status })
    .eq("id", validTargetId)
    .select("id, status")
    .single();

  const updated = unwrapData(data, error, "moderateUserStatusByAdmin");

  await adminRepository.recordAdminAuditLog(adminClient, {
    actorUserId: validActorId,
    action: "USER_STATUS_MODERATED",
    entityType: "profiles",
    entityId: validTargetId,
    status: "SUCCEEDED",
    payload: {
      before: { status: beforeRow?.status ?? null },
      after: { status: updated.status },
    },
  });

  return updated;
}
