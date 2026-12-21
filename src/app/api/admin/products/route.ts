import { z } from "zod";
import { adminProductFilterSchema } from "@/features/admin/schemas";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { productRepository } from "@/repositories";
import {
  deleteAdminProductWithAudit,
  runProductQuickActionWithAudit,
  saveAdminProductWithAudit,
} from "@/services/admin-cms.service";

const deleteProductPayloadSchema = z.object({
  productId: uuidSchema,
});

export async function GET(request: Request) {
  try {
    await requireAdminApiContext();
    const { searchParams } = new URL(request.url);
    const filter = parseWithSchema(adminProductFilterSchema, {
      q: searchParams.get("q") ?? undefined,
      productType: searchParams.get("productType") ?? undefined,
      publishingStatus: searchParams.get("publishingStatus") ?? undefined,
      featuredStatus: searchParams.get("featuredStatus") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const supabase = await createSupabaseServerClient();
    const result = await productRepository.listAdminProducts(supabase, filter);

    return noStoreJson({
      ok: true,
      items: result.items,
      total: result.total,
      page: filter.page,
      limit: filter.limit,
    });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const product = await saveAdminProductWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, product }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const product = await runProductQuickActionWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, product });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      deleteProductPayloadSchema,
      body,
      "A valid productId is required for deletion.",
    );

    const supabase = await createSupabaseServerClient();
    await deleteAdminProductWithAudit({
      client: supabase,
      actorUserId: session.userId,
      productId: input.productId,
    });

    return noStoreJson({ ok: true });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
