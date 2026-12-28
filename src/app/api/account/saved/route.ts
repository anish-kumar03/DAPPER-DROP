import { NextResponse } from "next/server";
import { z } from "zod";
import { toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { saveProductSchema, uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { userRepository } from "@/repositories";
import { ValidationError } from "@/utils/errors";

const removeSavedSchema = z.object({
  productId: uuidSchema,
});

export async function GET() {
  try {
    const session = await requireAuthApiContext();
    const supabase = await createSupabaseServerClient();
    const items = await userRepository.listSavedProductsDetailed(
      supabase,
      session.userId,
    );

    return NextResponse.json(
      { ok: true, items },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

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
      saveProductSchema,
      body,
      "Invalid saved deal payload.",
    );

    const supabase = await createSupabaseServerClient();
    const saved = await userRepository.saveProduct(supabase, session.userId, input);

    return NextResponse.json(
      { ok: true, saved },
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
      removeSavedSchema,
      body,
      "Valid productId is required.",
    );

    const supabase = await createSupabaseServerClient();
    await userRepository.removeSavedProduct(supabase, session.userId, input.productId);

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
