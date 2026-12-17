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
    payload: {
      role: valid.role,
    },
  });
}
