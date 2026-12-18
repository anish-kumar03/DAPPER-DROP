import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAuthApiContext } from "@/lib/auth/session";
import {
  createDapperDropFeedbackSchema,
  uuidSchema,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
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
    const session = await requireAuthApiContext();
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
