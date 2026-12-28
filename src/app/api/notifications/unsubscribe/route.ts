import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { isSupabaseAuthConfigured } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import { automationRepository } from "@/repositories";
import { verifyUnsubscribeToken } from "@/services/unsubscribe-token.service";
import { ConfigurationError, ValidationError } from "@/utils/errors";

const tokenBodySchema = z.object({
  token: z.string().trim().min(10).max(800),
});

async function handleUnsubscribe(rawToken: string) {
  const verified = verifyUnsubscribeToken(rawToken);
  if (!isSupabaseAuthConfigured()) {
    throw new ConfigurationError(
      "Database service is unconfigured in this preview environment.",
    );
  }
  const adminClient = createSupabaseAdminClient();
  await automationRepository.applyNotificationUnsubscribeDb(adminClient, {
    userId: verified.userId,
    notificationType: verified.type,
  });
  return verified.type;
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawToken = "";

    if (contentType.includes("application/json")) {
      const json = await readJsonBody(request);
      rawToken = parseWithSchema(
        tokenBodySchema,
        json,
        "Invalid unsubscribe verification token.",
      ).token;
    } else {
      const url = new URL(request.url);
      rawToken = url.searchParams.get("token") ?? "";
    }

    if (!rawToken) {
      throw new ValidationError("Missing unsubscribe verification token.");
    }

    const unsubscribedType = await handleUnsubscribe(rawToken);
    return noStoreJson({ ok: true, unsubscribedType });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawToken = url.searchParams.get("token") ?? "";
    if (!rawToken) {
      throw new ValidationError("Missing unsubscribe verification token.");
    }

    const unsubscribedType = await handleUnsubscribe(rawToken);
    return noStoreJson({ ok: true, unsubscribedType });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
