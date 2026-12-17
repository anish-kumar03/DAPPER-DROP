import { NextResponse } from "next/server";
import { z } from "zod";
import { accountDeletionRequestSchema } from "@/features/auth/schemas";
import { toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { userRepository } from "@/repositories";
import { logger } from "@/services/logger.service";
import { ValidationError } from "@/utils/errors";

const cancelDeletionSchema = z.object({
  requestId: uuidSchema,
});

export async function POST(request: Request) {
  try {
    const session = await requireAuthApiContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      accountDeletionRequestSchema,
      body,
      'Type "DELETE MY ACCOUNT" exactly to confirm your deletion request.',
    );

    const supabase = await createSupabaseServerClient();
    const created = await userRepository.createAccountDeletionRequest(
      supabase,
      session.userId,
      input.reason ?? null,
    );

    logger.info("Submitted account deletion request", {
      userId: session.userId,
      requestId: created.id,
    });

    return NextResponse.json(
      { ok: true, deletionRequest: created },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAuthApiContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      cancelDeletionSchema,
      body,
      "Valid deletion requestId is required.",
    );

    const supabase = await createSupabaseServerClient();
    const cancelled = await userRepository.cancelAccountDeletionRequest(
      supabase,
      session.userId,
      input.requestId,
    );

    logger.info("Cancelled account deletion request", {
      userId: session.userId,
      requestId: cancelled.id,
    });

    return NextResponse.json(
      { ok: true, deletionRequest: cancelled },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
