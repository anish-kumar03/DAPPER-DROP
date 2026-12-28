import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { productRepository } from "@/repositories";
import {
  deleteAdminProductWithAudit,
  saveAdminProductWithAudit,
} from "@/services/admin-cms.service";
import { NotFoundError, ValidationError } from "@/utils/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApiContext();
    const { id } = await context.params;
    const productId = parseWithSchema(uuidSchema, id);
    const supabase = await createSupabaseServerClient();
    const product = await productRepository.getAdminProductById(supabase, productId);

    if (!product) {
      throw new NotFoundError("Product was not found.");
    }

    return noStoreJson({ ok: true, product });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminApiContext();
    const { id } = await context.params;
    const productId = parseWithSchema(uuidSchema, id);
    const rawBody = await readJsonBody(request);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      throw new ValidationError("Request payload must be a JSON object.");
    }

    const supabase = await createSupabaseServerClient();
    const product = await saveAdminProductWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: { ...rawBody, id: productId },
    });

    return noStoreJson({ ok: true, product });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminApiContext();
    const { id } = await context.params;
    const productId = parseWithSchema(uuidSchema, id);
    const supabase = await createSupabaseServerClient();

    await deleteAdminProductWithAudit({
      client: supabase,
      actorUserId: session.userId,
      productId,
    });

    return noStoreJson({ ok: true });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
