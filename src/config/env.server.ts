import "server-only";

import {
  bootServerEnvSchema,
  strictServerEnvSchema,
  type BootServerEnv,
  type StrictServerEnv,
} from "@/lib/validation/env.schema";
import { ConfigurationError } from "@/utils/errors";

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
