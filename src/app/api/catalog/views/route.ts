import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { parseWithSchema } from "@/lib/validation/parse";
import { recordStorefrontProductView } from "@/services/discovery.service";

const viewTrackingSchema = z.object({
  productId: z.string().trim().min(1).max(160),
  referrerPath: z.string().trim().max(200).nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      viewTrackingSchema,
      body,
      "Invalid product view payload.",
    );

    const result = await recordStorefrontProductView({
      productId: input.productId,
      referrerPath: input.referrerPath ?? null,
    });

    return noStoreJson({ ok: true, ...result });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
