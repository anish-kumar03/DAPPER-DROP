import "server-only";

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/utils/errors";

export type AppSupabaseClient = SupabaseClient<Database>;

/**
 * Translates PostgREST / PostgreSQL errors into typed AppErrors without
 * exposing raw SQL internals to external consumers.
 */
export function mapDatabaseError(error: PostgrestError, operation: string): AppError {
  if (error.code === "42501") {
    return new ForbiddenError(`Permission denied while executing ${operation}.`);
  }
  if (error.code === "23505") {
    return new ValidationError(
      `Duplicate record constraint violated during ${operation}.`,
    );
  }
  if (error.code === "23514" || error.code === "23503" || error.code === "22P02") {
    return new ValidationError(
      `Data integrity constraint violated during ${operation}.`,
    );
  }
  if (error.code === "PGRST116") {
    return new NotFoundError(`Requested record was not found during ${operation}.`);
  }

  return new AppError(`Database operation failed during ${operation}.`, {
    code: "INTERNAL_ERROR",
    statusCode: 500,
    cause: error,
  });
}

export function unwrapData<T>(
  data: T | null,
  error: PostgrestError | null,
  operation: string,
): T {
  if (error) {
    throw mapDatabaseError(error, operation);
  }
  if (data === null) {
    throw new NotFoundError(`No data returned during ${operation}.`);
  }
  return data;
}
