import { z } from "zod";
import {
  currencyCodeSchema,
  safeExternalUrlSchema,
  slugSchema,
} from "@/lib/validation/common.schema";

export const dealCandidateSchema = z
  .object({
    providerId: slugSchema,
    externalProductId: z.string().trim().min(1).max(120),
    title: z.string().trim().min(2).max(240),
    brand: z.string().trim().min(1).max(120),
    department: z.enum(["menswear", "essentials", "footwear", "deal-discovery"]),
    currency: currencyCodeSchema.default("INR"),
    originalPriceMinor: z.number().int().positive(),
    salePriceMinor: z.number().int().positive(),
    affiliateUrl: safeExternalUrlSchema,
  })
  .refine((data) => data.salePriceMinor <= data.originalPriceMinor, {
    message: "Sale price cannot exceed original price.",
    path: ["salePriceMinor"],
  });

export type DealCandidateInput = z.infer<typeof dealCandidateSchema>;
