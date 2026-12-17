import "server-only";

import { z } from "zod";
import {
  bootServerEnvSchema,
  strictServerEnvSchema,
  type BootServerEnv,
  type StrictServerEnv,
} from "@/lib/validation/env.schema";
import { ConfigurationError } from "@/utils/errors";

function readRuntimeEnvVar(name: string): string | undefined {
  const value = process.env[name];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export function getRuntimeSupabasePublicConfig(): {
  supabaseUrl: string;
  supabaseAnonKey: string;
} | null {
  const parsed = z
    .object({
      supabaseUrl: z.string().trim().url(),
      supabaseAnonKey: z.string().trim().min(20),
    })
    .safeParse({
      supabaseUrl: readRuntimeEnvVar("NEXT_PUBLIC_SUPABASE_URL"),
      supabaseAnonKey: readRuntimeEnvVar("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    });

  return parsed.success ? parsed.data : null;
}

export function getRequiredSupabaseServiceConfig(): {
  supabaseUrl: string;
  serviceRoleKey: string;
} {
  const parsed = z
    .object({
      supabaseUrl: z.string().trim().url(),
      serviceRoleKey: z.string().trim().min(20),
    })
    .safeParse({
      supabaseUrl: readRuntimeEnvVar("NEXT_PUBLIC_SUPABASE_URL"),
      serviceRoleKey: readRuntimeEnvVar("SUPABASE_SERVICE_ROLE_KEY"),
    });

  if (parsed.success) {
    return parsed.data;
  }

  throw new ConfigurationError(
    "Missing or invalid required Supabase service-role configuration.",
    parsed.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  );
}

export function parseServerEnv(input: Record<string, unknown>): BootServerEnv {
  const result = bootServerEnvSchema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  throw new ConfigurationError(
    "Invalid server environment configuration.",
    result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  );
}

export function validateStrictServerEnv(
  input: Record<string, unknown>,
): StrictServerEnv {
  const result = strictServerEnvSchema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  throw new ConfigurationError(
    "Missing or invalid required server environment configuration.",
    result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  );
}

export function getServerEnv(): BootServerEnv {
  return parseServerEnv(process.env);
}

export function getRequiredServerEnv(): StrictServerEnv {
  return validateStrictServerEnv(process.env);
}
