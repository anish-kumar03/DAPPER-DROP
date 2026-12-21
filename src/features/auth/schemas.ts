import { z } from "zod";
import { normalizeIndianPhoneToE164 } from "@/features/auth/utils/phone";
import { emailSchema } from "@/lib/validation/common.schema";

export const authChannelSchema = z.enum(["email", "phone"]);
export const authIntentSchema = z.enum(["login", "register", "link"]);
export const otpVerificationTypeSchema = z.enum([
  "email",
  "sms",
  "email_change",
  "phone_change",
]);

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((value) => normalizeIndianPhoneToE164(value))
  .refine((value): value is string => value !== null, {
    message: "Enter a valid 10-digit Indian mobile number (+91).",
  });

export const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit verification code.");

export const sendOtpRequestSchema = z
  .object({
    channel: authChannelSchema,
    intent: authIntentSchema.default("login"),
    fullName: z.string().trim().max(120).optional(),
    email: emailSchema.optional(),
    phone: z.string().trim().optional(),
    captchaToken: z.string().trim().min(1).max(4096).optional(),
    challengeToken: z.string().trim().min(1).max(4096).optional(),
    next: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.intent === "register") {
      if (!data.fullName || data.fullName.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["fullName"],
          message: "Enter your full name (at least 2 characters).",
        });
      }
    }

    if (data.channel === "email") {
      if (!data.email) {
        ctx.addIssue({
          code: "custom",
          path: ["email"],
          message: "Enter a valid email address.",
        });
      }
      return;
    }

    const normalized = data.phone ? normalizeIndianPhoneToE164(data.phone) : null;
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Enter a valid 10-digit Indian mobile number (+91).",
      });
    }
  });

export const verifyOtpRequestSchema = z
  .object({
    channel: authChannelSchema,
    otpType: otpVerificationTypeSchema.optional(),
    email: emailSchema.optional(),
    phone: z.string().trim().optional(),
    token: otpCodeSchema,
    next: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.channel === "email" && !data.email) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Email address is required for OTP verification.",
      });
    }

    if (data.channel === "phone") {
      const normalized = data.phone ? normalizeIndianPhoneToE164(data.phone) : null;
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          path: ["phone"],
          message: "A valid Indian +91 mobile number is required for OTP verification.",
        });
      }
    }
  });

export const linkIdentitySchema = z
  .object({
    channel: authChannelSchema,
    email: emailSchema.optional(),
    phone: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.channel === "email" && !data.email) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Enter a valid email address to verify.",
      });
    }
    if (data.channel === "phone") {
      const normalized = data.phone ? normalizeIndianPhoneToE164(data.phone) : null;
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          path: ["phone"],
          message: "Enter a valid 10-digit Indian mobile number (+91).",
        });
      }
    }
  });

export const accountProfileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(120, "Display name cannot exceed 120 characters."),
});

export const accountDeletionRequestSchema = z.object({
  confirmationText: z
    .string()
    .trim()
    .refine(
      (value) => value === "DELETE MY ACCOUNT",
      'Type "DELETE MY ACCOUNT" exactly to confirm your deletion request.',
    ),
  reason: z.string().trim().max(500).optional(),
});

export type AuthChannel = z.infer<typeof authChannelSchema>;
export type AuthIntent = z.infer<typeof authIntentSchema>;
export type SendOtpRequestInput = z.infer<typeof sendOtpRequestSchema>;
export type VerifyOtpRequestInput = z.infer<typeof verifyOtpRequestSchema>;
export type LinkIdentityInput = z.infer<typeof linkIdentitySchema>;
export type AccountProfileUpdateInput = z.infer<typeof accountProfileUpdateSchema>;
export type AccountDeletionRequestInput = z.infer<typeof accountDeletionRequestSchema>;
