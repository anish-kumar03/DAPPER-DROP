import { z } from "zod";
import { e164PhoneSchema, emailSchema } from "@/lib/validation/common.schema";

export const alertSubscriptionSchema = z
  .object({
    channel: z.enum(["email", "sms"]),
    email: emailSchema.optional(),
    phone: e164PhoneSchema.optional(),
    department: z.enum(["menswear", "essentials", "footwear", "deal-discovery"]),
    minimumDiscountPercent: z.number().int().min(5).max(90).default(20),
  })
  .superRefine((value, ctx) => {
    if (value.channel === "email" && !value.email) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Email address is required when channel is email.",
      });
    }
    if (value.channel === "sms" && !value.phone) {
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Phone number in E.164 format is required when channel is sms.",
      });
    }
  });

export const dealAlertNotificationTypeSchema = z.enum([
  "PRICE_DROP_ALERT",
  "BACK_IN_STOCK",
  "NEW_DEAL_ALERT",
  "SAVED_PRODUCT_UPDATE",
  "DEAL_EXPIRY_REMINDER",
]);

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith("https://"), {
      message: "Push endpoint must use HTTPS.",
    }),
  p256dhKey: z.string().trim().min(16).max(500),
  authKey: z.string().trim().min(8).max(500),
  deviceLabel: z.string().trim().max(120).optional(),
});

export type AlertSubscriptionInput = z.infer<typeof alertSubscriptionSchema>;
export type DealAlertNotificationType = z.infer<typeof dealAlertNotificationTypeSchema>;
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
