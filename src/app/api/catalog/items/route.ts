import { z } from "zod";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { resolveCatalogItemsByIds } from "@/services/discovery.service";
import { ValidationError } from "@/utils/errors";

const identifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid catalog item identifier.");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const csvIds = (url.searchParams.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const multiIds = url.searchParams.getAll("id");
    const unique = Array.from(new Set([...multiIds, ...csvIds])).slice(0, 24);

    const validatedIds: string[] = [];
    for (const candidate of unique) {
      const parsed = identifierSchema.safeParse(candidate);
      if (!parsed.success) {
        throw new ValidationError("Invalid product identifier in batch lookup.");
      }
      validatedIds.push(parsed.data);
    }

    const result = await resolveCatalogItemsByIds(validatedIds);
    return noStoreJson(result);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
