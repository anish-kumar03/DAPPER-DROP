import { z } from "zod";
import {
  RateLimitError,
  assertSameOriginRequest,
  extractClientIp,
  noStoreJson,
  readJsonBody,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { parseWithSchema } from "@/lib/validation/parse";
import { enforcePublicApiRateLimit } from "@/services/auth-rate-limit.service";
import { recordStorefrontProductView } from "@/services/discovery.service";

const viewTrackingSchema = z.object({
  productId: z.string().trim().min(1).max(160),
  referrerPath: z.string().trim().max(200).nullable().optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request);
    const rate = enforcePublicApiRateLimit({
      scope: "catalog_views",
      clientIp: extractClientIp(request),
      maxRequests: 90,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      throw new RateLimitError(
        "Product view tracking rate limit exceeded.",
        rate.retryAfterSeconds,
      );
    }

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
