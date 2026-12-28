import { NextResponse } from "next/server";
import { z } from "zod";
import { toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  updateNotificationPreferencesSchema,
  uuidSchema,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { userRepository } from "@/repositories";
import { ValidationError } from "@/utils/errors";

const markReadSchema = z.union([
  z.object({ markAll: z.literal(true) }),
  z.object({ notificationId: uuidSchema }),
]);

export async function PUT(request: Request) {
  try {
    const session = await requireAuthApiContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      updateNotificationPreferencesSchema,
      body,
      "Invalid notification settings payload.",
    );

    const supabase = await createSupabaseServerClient();
    const updated = await userRepository.upsertOwnNotificationPreferences(
      supabase,
      session.userId,
      input,
    );

    return NextResponse.json(
      { ok: true, notificationPreferences: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAuthApiContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      markReadSchema,
      body,
      "Provide either notificationId or markAll=true.",
    );

    const supabase = await createSupabaseServerClient();
    if ("markAll" in input) {
      await userRepository.markAllNotificationsRead(supabase, session.userId);
      return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const updated = await userRepository.markNotificationRead(
      supabase,
      session.userId,
      input.notificationId,
    );

    return NextResponse.json(
      { ok: true, notification: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
