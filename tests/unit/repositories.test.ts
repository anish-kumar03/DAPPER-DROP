import { describe, expect, it, vi } from "vitest";
import { offerRepository, productRepository, userRepository } from "@/repositories";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { ValidationError } from "@/utils/errors";

function createUnusedMockClient(): AppSupabaseClient {
  return {
    from: vi.fn(),
    rpc: vi.fn(),
  } as unknown as AppSupabaseClient;
}

describe("Repository Zod write guards", () => {
  it("fails closed before hitting DB on invalid product write payloads", async () => {
    const client = createUnusedMockClient();

    await expect(
      productRepository.upsertProduct(client, {
        slug: "Invalid Slug With Spaces!",
        title: "X",
        brandId: "not-a-uuid",
        categoryId: "not-a-uuid",
        productType: "AFFILIATE",
        publishingStatus: "DRAFT",
        featuredStatus: "NONE",
      }),
    ).rejects.toThrow(ValidationError);

    expect(client.from).not.toHaveBeenCalled();
  });

  it("fails closed when recording stock transition OUT_OF_STOCK on failed API check", async () => {
    const client = createUnusedMockClient();

    await expect(
      offerRepository.recordStockObservation(client, {
        offerId: "50000000-0000-4000-8000-000000000001",
        productId: "40000000-0000-4000-8000-000000000001",
        marketplaceId: "30000000-0000-4000-8000-000000000001",
        newStatus: "OUT_OF_STOCK",
        sourceReference: "sync:timeout",
        apiCheckSucceeded: false,
      }),
    ).rejects.toThrow(ValidationError);

    expect(client.from).not.toHaveBeenCalled();
  });

  it("rejects non-UUID user IDs in userRepository", async () => {
    const client = createUnusedMockClient();

    await expect(userRepository.getOwnProfile(client, "malicious-id")).rejects.toThrow(
      ValidationError,
    );

    expect(client.from).not.toHaveBeenCalled();
  });
});
