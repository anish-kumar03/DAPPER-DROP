import { NextResponse } from "next/server";
import { z } from "zod";
import { toAuthApiErrorResponse } from "@/lib/auth/http";
import { APP_ROLES } from "@/lib/auth/roles";
import {
  requireAdminApiContext,
  requireSuperAdminApiContext,
} from "@/lib/auth/session";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { roleRepository } from "@/repositories";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { logger } from "@/services/logger.service";
import { ValidationError } from "@/utils/errors";

const roleMutationSchema = z.object({
  targetUserId: uuidSchema,
  role: z.enum(APP_ROLES),
});

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("user_roles")
      .select("id, user_id, role, granted_by, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw new ValidationError("Unable to retrieve role assignments.");
    }

    return NextResponse.json(
      { ok: true, roles: data ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdminApiContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      roleMutationSchema,
      body,
      "Invalid role assignment payload.",
    );

    const assigned = await roleRepository.assignUserRoleBySuperAdmin({
      actorUserId: session.userId,
      actorRoles: session.roles,
      targetUserId: input.targetUserId,
      role: input.role,
    });

    logger.info("Role assigned by SUPER_ADMIN", {
      actorUserId: session.userId,
      targetUserId: input.targetUserId,
      role: input.role,
    });

    return NextResponse.json(
      { ok: true, assignment: assigned },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireSuperAdminApiContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      roleMutationSchema,
      body,
      "Invalid role revocation payload.",
    );

    await roleRepository.revokeUserRoleBySuperAdmin({
      actorUserId: session.userId,
      actorRoles: session.roles,
      targetUserId: input.targetUserId,
      role: input.role,
    });

    logger.info("Role revoked by SUPER_ADMIN", {
      actorUserId: session.userId,
      targetUserId: input.targetUserId,
      role: input.role,
    });

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
