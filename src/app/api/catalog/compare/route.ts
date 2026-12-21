import { z } from "zod";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { getComparisonCatalogData } from "@/services/discovery.service";
import { ValidationError } from "@/utils/errors";

const identifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid product comparison identifier.");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const multiIds = url.searchParams.getAll("id");
    const csvIds = (url.searchParams.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const rawList = Array.from(new Set([...multiIds, ...csvIds])).slice(0, 4);

    const validatedIds: string[] = [];
    for (const candidate of rawList) {
      const parsed = identifierSchema.safeParse(candidate);
      if (!parsed.success) {
        throw new ValidationError(
          "Invalid product identifier supplied for comparison.",
        );
      }
      validatedIds.push(parsed.data);
    }

    const result = await getComparisonCatalogData(validatedIds);
    return noStoreJson(result);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
