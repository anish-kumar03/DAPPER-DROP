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

export type AlertSubscriptionInput = z.infer<typeof alertSubscriptionSchema>;
