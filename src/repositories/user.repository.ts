import "server-only";

import type { Tables } from "@/lib/db/types";
import {
  saveProductSchema,
  updateNotificationPreferencesSchema,
  updateProfileSchema,
  updateUserPreferencesSchema,
  uuidSchema,
  type SaveProductInput,
  type UpdateNotificationPreferencesInput,
  type UpdateProfileInput,
  type UpdateUserPreferencesInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type ProfileRow = Tables<"profiles">;
export type UserPreferencesRow = Tables<"user_preferences">;
export type UserNotificationPreferencesRow = Tables<"user_notification_preferences">;
export type SavedProductRow = Tables<"saved_products">;

export async function getOwnProfile(
  client: AppSupabaseClient,
  userId: string,
): Promise<ProfileRow | null> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .eq("id", validUserId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getOwnProfile");
  }
  return data;
}

export async function updateOwnProfile(
  client: AppSupabaseClient,
  userId: string,
  rawInput: UpdateProfileInput,
): Promise<ProfileRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const input = parseWithSchema(
    updateProfileSchema,
    rawInput,
    "Invalid profile update payload.",
  );

  const { data, error } = await client
    .from("profiles")
    .update({
      ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
      ...(input.phoneE164 !== undefined ? { phone_e164: input.phoneE164 } : {}),
    })
    .eq("id", validUserId)
    .select("*")
    .single();

  return unwrapData(data, error, "updateOwnProfile");
}

export async function upsertOwnPreferences(
  client: AppSupabaseClient,
  userId: string,
  rawInput: UpdateUserPreferencesInput,
): Promise<UserPreferencesRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const input = parseWithSchema(
    updateUserPreferencesSchema,
    rawInput,
    "Invalid user preferences payload.",
  );

  const { data, error } = await client
    .from("user_preferences")
    .upsert(
      {
        user_id: validUserId,
        preferred_currency: input.preferredCurrency,
        preferred_departments: input.preferredDepartments,
        preferred_sizes: input.preferredSizes,
        max_budget_minor: input.maxBudgetMinor ?? null,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertOwnPreferences");
}

export async function upsertOwnNotificationPreferences(
  client: AppSupabaseClient,
  userId: string,
  rawInput: UpdateNotificationPreferencesInput,
): Promise<UserNotificationPreferencesRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const input = parseWithSchema(
    updateNotificationPreferencesSchema,
    rawInput,
    "Invalid notification preferences payload.",
  );

  const { data, error } = await client
    .from("user_notification_preferences")
    .upsert(
      {
        user_id: validUserId,
        email_alerts_enabled: input.emailAlertsEnabled,
        sms_alerts_enabled: input.smsAlertsEnabled,
        weekly_digest_enabled: input.weeklyDigestEnabled,
        min_discount_percent: input.minDiscountPercent,
        quiet_hours_start: input.quietHoursStart ?? null,
        quiet_hours_end: input.quietHoursEnd ?? null,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertOwnNotificationPreferences");
}

export async function listSavedProducts(
  client: AppSupabaseClient,
  userId: string,
): Promise<SavedProductRow[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("saved_products")
    .select("*")
    .eq("user_id", validUserId)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapDatabaseError(error, "listSavedProducts");
  }
  return data ?? [];
}

export async function saveProduct(
  client: AppSupabaseClient,
  userId: string,
  rawInput: SaveProductInput,
): Promise<SavedProductRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const input = parseWithSchema(
    saveProductSchema,
    rawInput,
    "Invalid save product payload.",
  );

  const { data, error } = await client
    .from("saved_products")
    .upsert(
      {
        user_id: validUserId,
        product_id: input.productId,
        offer_id: input.offerId ?? null,
        target_price: input.targetPrice ?? null,
        notes: input.notes ?? null,
      },
      { onConflict: "user_id,product_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "saveProduct");
}

export async function removeSavedProduct(
  client: AppSupabaseClient,
  userId: string,
  productId: string,
): Promise<void> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const validProductId = parseWithSchema(uuidSchema, productId);

  const { error } = await client
    .from("saved_products")
    .delete()
    .eq("user_id", validUserId)
    .eq("product_id", validProductId);

  if (error) {
    throw mapDatabaseError(error, "removeSavedProduct");
  }
}
