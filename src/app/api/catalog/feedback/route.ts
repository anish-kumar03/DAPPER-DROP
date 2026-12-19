import {
  RateLimitError,
  assertSameOriginRequest,
  extractClientIp,
  noStoreJson,
  readJsonBody,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import {
  createDapperDropFeedbackSchema,
  uuidSchema,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { enforcePublicApiRateLimit } from "@/services/auth-rate-limit.service";
import {
  listDapperDropProductFeedback,
  submitDapperDropProductFeedback,
} from "@/services/discovery.service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const productId = parseWithSchema(
      uuidSchema,
      url.searchParams.get("productId"),
      "A valid productId UUID is required.",
    );

    const feedback = await listDapperDropProductFeedback(productId);
    return noStoreJson({ feedback });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request);
    const session = await requireAuthApiContext();
    const rate = enforcePublicApiRateLimit({
      scope: "catalog_feedback",
      clientIp: extractClientIp(request),
      actorId: session.userId,
      maxRequests: 10,
      windowSeconds: 900,
    });
    if (!rate.allowed) {
      throw new RateLimitError(
        "Feedback submission rate limit exceeded. Please retry later.",
        rate.retryAfterSeconds,
      );
    }

    const body = await readJsonBody(request);
    const input = parseWithSchema(
      createDapperDropFeedbackSchema,
      body,
      "Invalid feedback payload.",
    );

    const item = await submitDapperDropProductFeedback(session.userId, input);
    return noStoreJson({ ok: true, item }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
