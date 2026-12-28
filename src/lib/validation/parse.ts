import type { ZodType } from "zod";
import type { ApiErrorDetail } from "@/types/api";
import { ValidationError } from "@/utils/errors";

/**
 * Parses untrusted input with a Zod schema and throws a structured ValidationError.
 */
export function parseWithSchema<TOutput>(
  schema: ZodType<TOutput>,
  input: unknown,
  message = "Input validation failed.",
): TOutput {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  const details: ApiErrorDetail[] = result.error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : undefined,
    message: issue.message,
  }));

  throw new ValidationError(message, details);
}
