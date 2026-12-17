import { NextResponse } from "next/server";
import { accountProfileUpdateSchema } from "@/features/auth/schemas";
import { toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import { userRepository } from "@/repositories";
import { ValidationError } from "@/utils/errors";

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
      accountProfileUpdateSchema,
      body,
      "Invalid display name update.",
    );

    const supabase = await createSupabaseServerClient();
    const updated = await userRepository.updateOwnProfile(supabase, session.userId, {
      fullName: input.fullName,
    });

    return NextResponse.json(
      {
        ok: true,
        profile: {
          id: updated.id,
          fullName: updated.full_name,
          updatedAt: updated.updated_at,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
