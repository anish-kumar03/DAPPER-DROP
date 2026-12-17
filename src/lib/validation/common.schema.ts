import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must contain lowercase alphanumeric segments.",
  );

export const currencyCodeSchema = z.enum(["INR", "USD"]);

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const e164PhoneSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{6,14}$/,
    "Phone number must be in E.164 format (e.g. +919876543210).",
  );

export const safeExternalUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((rawUrl) => {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  }, "Only HTTP and HTTPS URLs are permitted.");
