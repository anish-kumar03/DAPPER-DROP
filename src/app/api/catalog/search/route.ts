import { z } from "zod";
import {
  catalogSearchParamsSchema,
  toDiscoverySearchQuery,
} from "@/features/catalog/utils/catalog-query";
import {
  RateLimitError,
  extractClientIp,
  noStoreJson,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { getOptionalAuthContext } from "@/lib/auth/session";
import { enforcePublicApiRateLimit } from "@/services/auth-rate-limit.service";
import {
  getCatalogSearchSuggestions,
  searchStorefrontCatalog,
} from "@/services/discovery.service";
import { ValidationError } from "@/utils/errors";

const suggestQuerySchema = z.object({
  q: z.string().trim().max(120).default(""),
});

export async function GET(request: Request) {
  try {
    const rate = enforcePublicApiRateLimit({
      scope: "catalog_search",
      clientIp: extractClientIp(request),
      maxRequests: 360,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      throw new RateLimitError(
        "Search API rate limit exceeded. Retry in a few seconds.",
        rate.retryAfterSeconds,
      );
    }

    const url = new URL(request.url);
    const params = url.searchParams;
    const isSuggest = params.get("suggest") === "1";

    const session = await getOptionalAuthContext();

    if (isSuggest) {
      const parsed = suggestQuerySchema.safeParse({
        q: params.get("q") ?? "",
      });
      if (!parsed.success) {
        throw new ValidationError("Invalid search suggestion query.");
      }
      const suggestions = await getCatalogSearchSuggestions({
        q: parsed.data.q,
        userId: session?.userId ?? null,
      });
      return noStoreJson(suggestions);
    }

    const rawRecord: Record<string, string> = {};
    for (const [key, value] of params.entries()) {
      if (value.trim() !== "") {
        rawRecord[key] = value;
      }
    }

    const parsedSearch = catalogSearchParamsSchema.safeParse(rawRecord);
    if (!parsedSearch.success) {
      throw new ValidationError(
        "Invalid catalog search parameters.",
        parsedSearch.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      );
    }

    const rawLimit = params.get("limit");
    let pageSize = 12;
    if (rawLimit !== null) {
      const limitResult = z.coerce.number().int().min(1).max(48).safeParse(rawLimit);
      if (!limitResult.success) {
        throw new ValidationError("Result limit must be between 1 and 48.");
      }
      pageSize = limitResult.data;
    }

    const data = parsedSearch.data;
    const resolvedAvailability =
      data.availability ?? (data.inStockOnly ? "IN_STOCK" : "ALL");
    const resolvedSort = data.sort === "featured" ? "recommended" : data.sort;

    const query = toDiscoverySearchQuery(
      {
        q: data.q || undefined,
        department: data.department,
        category: data.category || undefined,
        brand: data.brand || undefined,
        minPrice: data.minPrice,
        maxPrice: data.maxPrice,
        minDiscount: data.minDiscount,
        maxDiscount: data.maxDiscount,
        marketplace: data.marketplace || undefined,
        availability: resolvedAvailability,
        inStockOnly: resolvedAvailability === "IN_STOCK",
        size: data.size || undefined,
        color: data.color || undefined,
        minRating: data.minRating,
        sort: resolvedSort,
        page: data.page,
      },
      pageSize,
    );

    const results = await searchStorefrontCatalog(query, {
      recordHistoryUserId: session?.userId ?? null,
    });

    return noStoreJson(results);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
