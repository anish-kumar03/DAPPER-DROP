import { describe, expect, it } from "vitest";
import { redactSensitiveFields } from "@/services/logger.service";
import {
  ConfigurationError,
  ValidationError,
  toSafeErrorPayload,
} from "@/utils/errors";

describe("Error serialization and log redaction", () => {
  it("masks internal details for ConfigurationError", () => {
    const err = new ConfigurationError("Missing SUPABASE_SERVICE_ROLE_KEY", [
      { field: "SUPABASE_SERVICE_ROLE_KEY", message: "Required" },
    ]);

    const payload = toSafeErrorPayload(err);
    expect(payload).toEqual({
      code: "CONFIGURATION_ERROR",
      message: "Service configuration is incomplete.",
      statusCode: 500,
    });
  });

  it("preserves safe field details for ValidationError", () => {
    const err = new ValidationError("Invalid alert subscription.", [
      { field: "email", message: "Invalid email address" },
    ]);

    const payload = toSafeErrorPayload(err);
    expect(payload.statusCode).toBe(400);
    expect(payload.details).toEqual([
      { field: "email", message: "Invalid email address" },
    ]);
  });

  it("masks unknown runtime errors cleanly", () => {
    const payload = toSafeErrorPayload(new Error("raw postgres password leaked"));
    expect(payload).toEqual({
      code: "INTERNAL_ERROR",
      message: "An unexpected internal error occurred.",
      statusCode: 500,
    });
  });

  it("recursively redacts sensitive keys from structured logs", () => {
    const sanitized = redactSensitiveFields({
      requestId: "req_123",
      FLIPKART_AFFILIATE_TOKEN: "secret-affiliate-token",
      nested: {
        smtpPass: "smtp-secret",
        authorization: "Bearer abc",
        safeField: "ok",
      },
    });

    expect(sanitized).toEqual({
      requestId: "req_123",
      FLIPKART_AFFILIATE_TOKEN: "[REDACTED]",
      nested: {
        smtpPass: "[REDACTED]",
        authorization: "[REDACTED]",
        safeField: "ok",
      },
    });
  });
});
