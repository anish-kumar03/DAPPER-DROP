import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  reconcileAffiliateConversionSchema,
  upsertAdSlotSchema,
  upsertMonetizationSettingsSchema,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  getAdminMonetizationWorkspace,
  reconcileAffiliateConversionWithAudit,
  saveAdSlotWithAudit,
  saveMonetizationSettingsWithAudit,
} from "@/services/monetization.service";

const monetizationUpdateUnion = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SAVE_SETTINGS"),
    settings: upsertMonetizationSettingsSchema,
  }),
  z.object({
    action: z.literal("SAVE_AD_SLOT"),
    slot: upsertAdSlotSchema,
  }),
]);

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const workspace = await getAdminMonetizationWorkspace(supabase);
    return noStoreJson({ ok: true, workspace });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      monetizationUpdateUnion,
      body,
      "Invalid monetization update payload.",
    );

    const supabase = await createSupabaseServerClient();
    if (input.action === "SAVE_SETTINGS") {
      const settings = await saveMonetizationSettingsWithAudit({
        client: supabase,
        actorUserId: admin.userId,
        rawInput: input.settings,
      });
      return noStoreJson({ ok: true, settings });
    }

    const slot = await saveAdSlotWithAudit({
      client: supabase,
      actorUserId: admin.userId,
      rawInput: input.slot,
    });
    return noStoreJson({ ok: true, slot });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      reconcileAffiliateConversionSchema,
      body,
      "Invalid affiliate conversion reconciliation payload.",
    );

    const supabase = await createSupabaseServerClient();
    const conversion = await reconcileAffiliateConversionWithAudit({
      client: supabase,
      actorUserId: admin.userId,
      rawInput: input,
    });

    return noStoreJson({ ok: true, conversion }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
