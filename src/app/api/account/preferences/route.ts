import { NextResponse } from "next/server";
import { toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { updateUserPreferencesSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { userRepository } from "@/repositories";
import { ValidationError } from "@/utils/errors";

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
      updateUserPreferencesSchema,
      body,
      "Invalid account preferences payload.",
    );

    const supabase = await createSupabaseServerClient();
    const updated = await userRepository.upsertOwnPreferences(
      supabase,
      session.userId,
      input,
    );

    return NextResponse.json(
      { ok: true, preferences: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
