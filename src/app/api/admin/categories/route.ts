import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { categoryRepository } from "@/repositories";
import {
  deleteAdminCategoryWithAudit,
  saveAdminCategoryWithAudit,
} from "@/services/admin-cms.service";

const deleteCategorySchema = z.object({
  categoryId: uuidSchema,
});

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const categories = await categoryRepository.listAllCategoriesAdmin(supabase);
    return noStoreJson({ ok: true, categories });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const category = await saveAdminCategoryWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, category }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      deleteCategorySchema,
      body,
      "A valid categoryId is required.",
    );

    const supabase = await createSupabaseServerClient();
    await deleteAdminCategoryWithAudit({
      client: supabase,
      actorUserId: session.userId,
      categoryId: input.categoryId,
    });

    return noStoreJson({ ok: true });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
