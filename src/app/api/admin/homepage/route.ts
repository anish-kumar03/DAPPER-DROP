import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { adminRepository } from "@/repositories";
import {
  deleteAdminBannerWithAudit,
  saveAdminBannerWithAudit,
  saveAdminHomepageSectionWithAudit,
} from "@/services/admin-cms.service";

const deleteBannerSchema = z.object({
  bannerId: uuidSchema,
});

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const [sections, banners] = await Promise.all([
      adminRepository.listHomepageSections(supabase),
      adminRepository.listAllBannersAdmin(supabase),
    ]);

    return noStoreJson({ ok: true, sections, banners });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const section = await saveAdminHomepageSectionWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, section });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const banner = await saveAdminBannerWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, banner }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      deleteBannerSchema,
      body,
      "A valid bannerId is required.",
    );

    const supabase = await createSupabaseServerClient();
    await deleteAdminBannerWithAudit({
      client: supabase,
      actorUserId: session.userId,
      bannerId: input.bannerId,
    });

    return noStoreJson({ ok: true });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
