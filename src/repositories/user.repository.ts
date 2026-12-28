import "server-only";

import { z } from "zod";
import type { Tables } from "@/lib/db/types";
import {
  recordSearchHistorySchema,
  saveProductSchema,
  updateNotificationPreferencesSchema,
  updateProfileSchema,
  updateUserPreferencesSchema,
  uuidSchema,
  type RecordSearchHistoryInput,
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
import { ForbiddenError } from "@/utils/errors";

export type ProfileRow = Tables<"profiles">;
export type UserPreferencesRow = Tables<"user_preferences">;
export type UserNotificationPreferencesRow = Tables<"user_notification_preferences">;
export type SavedProductRow = Tables<"saved_products">;
export type RecentlyViewedRow = Tables<"recently_viewed">;
export type OutboundClickRow = Tables<"outbound_clicks">;
export type SearchHistoryRow = Tables<"search_history">;
export type NotificationRow = Tables<"notifications">;
export type AccountDeletionRequestRow = Tables<"account_deletion_requests">;

export interface SavedProductDetailed extends SavedProductRow {
  product: {
    id: string;
    slug: string;
    title: string;
    publishing_status: string;
  } | null;
}

export interface RecentlyViewedDetailed extends RecentlyViewedRow {
  product: {
    id: string;
    slug: string;
    title: string;
  } | null;
}

export interface OutboundClickDetailed extends OutboundClickRow {
  product: {
    slug: string;
    title: string;
  } | null;
  marketplace: {
    code: string;
    name: string;
  } | null;
}

const deletionReasonSchema = z.string().trim().max(500).nullable().optional();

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

export async function getOwnPreferences(
  client: AppSupabaseClient,
  userId: string,
): Promise<UserPreferencesRow | null> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("user_preferences")
    .select("*")
    .eq("user_id", validUserId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getOwnPreferences");
  }
  return data;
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

export async function getOwnNotificationPreferences(
  client: AppSupabaseClient,
  userId: string,
): Promise<UserNotificationPreferencesRow | null> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("user_notification_preferences")
    .select("*")
    .eq("user_id", validUserId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getOwnNotificationPreferences");
  }
  return data;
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
        ...(input.priceDropAlerts !== undefined
          ? { price_drop_alerts: input.priceDropAlerts }
          : {}),
        ...(input.backInStockAlerts !== undefined
          ? { back_in_stock_alerts: input.backInStockAlerts }
          : {}),
        ...(input.newDealAlerts !== undefined
          ? { new_deal_alerts: input.newDealAlerts }
          : {}),
        ...(input.savedProductUpdates !== undefined
          ? { saved_product_updates: input.savedProductUpdates }
          : {}),
        ...(input.dealExpiryReminders !== undefined
          ? { deal_expiry_reminders: input.dealExpiryReminders }
          : {}),
        ...(input.pushAlertsEnabled !== undefined
          ? { push_alerts_enabled: input.pushAlertsEnabled }
          : {}),
        ...(input.unsubscribedAll !== undefined
          ? { unsubscribed_all: input.unsubscribedAll }
          : {}),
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

export async function listSavedProductsDetailed(
  client: AppSupabaseClient,
  userId: string,
): Promise<SavedProductDetailed[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("saved_products")
    .select(
      `
      *,
      product:products (
        id,
        slug,
        title,
        publishing_status
      )
    `,
    )
    .eq("user_id", validUserId)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapDatabaseError(error, "listSavedProductsDetailed");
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

export async function listRecentlyViewedDetailed(
  client: AppSupabaseClient,
  userId: string,
  limit = 20,
): Promise<RecentlyViewedDetailed[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("recently_viewed")
    .select(
      `
      *,
      product:products (
        id,
        slug,
        title
      )
    `,
    )
    .eq("user_id", validUserId)
    .order("viewed_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw mapDatabaseError(error, "listRecentlyViewedDetailed");
  }
  return data ?? [];
}

export async function recordRecentlyViewed(
  client: AppSupabaseClient,
  userId: string,
  productId: string,
): Promise<RecentlyViewedRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const validProductId = parseWithSchema(uuidSchema, productId);

  const { data, error } = await client
    .from("recently_viewed")
    .upsert(
      {
        user_id: validUserId,
        product_id: validProductId,
        viewed_at: new Date().toISOString(),
      },
      { onConflict: "user_id,product_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "recordRecentlyViewed");
}

export async function listOutboundClicksDetailed(
  client: AppSupabaseClient,
  userId: string,
  limit = 30,
): Promise<OutboundClickDetailed[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("outbound_clicks")
    .select(
      `
      *,
      product:products (
        slug,
        title
      ),
      marketplace:marketplaces (
        code,
        name
      )
    `,
    )
    .eq("user_id", validUserId)
    .order("clicked_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw mapDatabaseError(error, "listOutboundClicksDetailed");
  }
  return data ?? [];
}

export async function listSearchHistory(
  client: AppSupabaseClient,
  userId: string,
  limit = 20,
): Promise<SearchHistoryRow[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("search_history")
    .select("*")
    .eq("user_id", validUserId)
    .order("searched_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw mapDatabaseError(error, "listSearchHistory");
  }
  return data ?? [];
}

export async function recordSearchHistory(
  client: AppSupabaseClient,
  userId: string,
  rawInput: RecordSearchHistoryInput,
): Promise<SearchHistoryRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const input = parseWithSchema(
    recordSearchHistorySchema,
    rawInput,
    "Invalid search history payload.",
  );

  const { data, error } = await client
    .from("search_history")
    .insert({
      user_id: validUserId,
      query_text: input.queryText,
      department_filter: input.departmentFilter ?? null,
      result_count: input.resultCount,
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordSearchHistory");
}

export async function listNotifications(
  client: AppSupabaseClient,
  userId: string,
  limit = 30,
): Promise<NotificationRow[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("notifications")
    .select("*")
    .eq("user_id", validUserId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw mapDatabaseError(error, "listNotifications");
  }
  return data ?? [];
}

export async function markNotificationRead(
  client: AppSupabaseClient,
  userId: string,
  notificationId: string,
): Promise<NotificationRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const validNotificationId = parseWithSchema(uuidSchema, notificationId);

  const { data, error } = await client
    .from("notifications")
    .update({
      status: "READ",
      read_at: new Date().toISOString(),
    })
    .eq("id", validNotificationId)
    .eq("user_id", validUserId)
    .select("*")
    .single();

  return unwrapData(data, error, "markNotificationRead");
}

export async function markAllNotificationsRead(
  client: AppSupabaseClient,
  userId: string,
): Promise<void> {
  const validUserId = parseWithSchema(uuidSchema, userId);

  const { error } = await client
    .from("notifications")
    .update({
      status: "READ",
      read_at: new Date().toISOString(),
    })
    .eq("user_id", validUserId)
    .neq("status", "READ");

  if (error) {
    throw mapDatabaseError(error, "markAllNotificationsRead");
  }
}

export async function getActiveDeletionRequest(
  client: AppSupabaseClient,
  userId: string,
): Promise<AccountDeletionRequestRow | null> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("account_deletion_requests")
    .select("*")
    .eq("user_id", validUserId)
    .eq("status", "PENDING")
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getActiveDeletionRequest");
  }
  return data;
}

export async function createAccountDeletionRequest(
  client: AppSupabaseClient,
  userId: string,
  rawReason?: string | null,
): Promise<AccountDeletionRequestRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const reason = parseWithSchema(
    deletionReasonSchema,
    rawReason,
    "Deletion reason must be 500 characters or fewer.",
  );

  const existing = await getActiveDeletionRequest(client, validUserId);
  if (existing) {
    throw new ForbiddenError("An account deletion request is already pending review.");
  }

  const { data, error } = await client
    .from("account_deletion_requests")
    .insert({
      user_id: validUserId,
      reason: reason && reason.length > 0 ? reason : null,
      status: "PENDING",
    })
    .select("*")
    .single();

  return unwrapData(data, error, "createAccountDeletionRequest");
}

export async function cancelAccountDeletionRequest(
  client: AppSupabaseClient,
  userId: string,
  requestId: string,
): Promise<AccountDeletionRequestRow> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const validRequestId = parseWithSchema(uuidSchema, requestId);

  const { data, error } = await client
    .from("account_deletion_requests")
    .update({ status: "CANCELLED" })
    .eq("id", validRequestId)
    .eq("user_id", validUserId)
    .eq("status", "PENDING")
    .select("*")
    .single();

  return unwrapData(data, error, "cancelAccountDeletionRequest");
}
