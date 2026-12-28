import type { Database } from "@/lib/db/types";

export const APP_ROLES = ["USER", "ADMIN", "SUPER_ADMIN"] as const;

export type PrimaryAppRole = (typeof APP_ROLES)[number];
export type DatabaseAppRole = Database["public"]["Enums"]["app_role"];

export function resolveEffectiveRoles(
  rawRoles: readonly DatabaseAppRole[],
): DatabaseAppRole[] {
  const set = new Set<DatabaseAppRole>(rawRoles);
  if (set.size === 0) {
    set.add("USER");
  }
  return Array.from(set);
}

export function hasRequiredRole(
  userRoles: readonly DatabaseAppRole[],
  allowedRoles: readonly DatabaseAppRole[],
): boolean {
  return allowedRoles.some((role) => userRoles.includes(role));
}

export function isAdminRole(userRoles: readonly DatabaseAppRole[]): boolean {
  return hasRequiredRole(userRoles, ["ADMIN", "SUPER_ADMIN"]);
}

export function isSuperAdminRole(userRoles: readonly DatabaseAppRole[]): boolean {
  return hasRequiredRole(userRoles, ["SUPER_ADMIN"]);
}

export function getHighestRoleLabel(
  userRoles: readonly DatabaseAppRole[],
): DatabaseAppRole {
  if (userRoles.includes("SUPER_ADMIN")) {
    return "SUPER_ADMIN";
  }
  if (userRoles.includes("ADMIN")) {
    return "ADMIN";
  }
  if (userRoles.includes("EDITOR")) {
    return "EDITOR";
  }
  return "USER";
}

/**
 * Only SUPER_ADMIN users are permitted to assign or revoke privileged roles via server workflows.
 */
export function canAssignTargetRole(
  actorRoles: readonly DatabaseAppRole[],
  targetRole: PrimaryAppRole,
): boolean {
  if (!APP_ROLES.includes(targetRole)) {
    return false;
  }
  return isSuperAdminRole(actorRoles);
}
