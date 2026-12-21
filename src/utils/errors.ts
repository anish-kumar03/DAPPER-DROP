import type { ApiErrorDetail, ApiErrorPayload } from "@/types/api";

export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "CONFIGURATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "EXTERNAL_PROVIDER_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode: number;
  public readonly details?: readonly ApiErrorDetail[];

  public constructor(
    message: string,
    options: {
      code: AppErrorCode;
      statusCode: number;
      details?: readonly ApiErrorDetail[];
      cause?: unknown;
    },
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.details = options.details;
  }
}

export class ValidationError extends AppError {
  public constructor(message: string, details?: readonly ApiErrorDetail[]) {
    super(message, {
      code: "VALIDATION_ERROR",
      statusCode: 400,
      details,
    });
  }
}

export class ConfigurationError extends AppError {
  public constructor(message: string, details?: readonly ApiErrorDetail[]) {
    super(message, {
      code: "CONFIGURATION_ERROR",
      statusCode: 500,
      details,
    });
  }
}

export class UnauthorizedError extends AppError {
  public constructor(message = "Authentication is required.") {
    super(message, {
      code: "UNAUTHORIZED",
      statusCode: 401,
    });
  }
}

export class ForbiddenError extends AppError {
  public constructor(message = "You do not have permission to perform this action.") {
    super(message, {
      code: "FORBIDDEN",
      statusCode: 403,
    });
  }
}

export class NotFoundError extends AppError {
  public constructor(message = "Requested resource was not found.") {
    super(message, {
      code: "NOT_FOUND",
      statusCode: 404,
    });
  }
}

export class ExternalProviderError extends AppError {
  public readonly provider: string;

  public constructor(provider: string, message: string, cause?: unknown) {
    super(message, {
      code: "EXTERNAL_PROVIDER_ERROR",
      statusCode: 502,
      cause,
    });
    this.provider = provider;
  }
}

/**
 * Converts unknown thrown values into a client-safe payload without leaking
 * stack traces, SQL errors, or internal secret details.
 */
export function toSafeErrorPayload(error: unknown): ApiErrorPayload {
  if (error instanceof AppError) {
    // Do not expose internal configuration diagnostics to external callers.
    if (error.code === "CONFIGURATION_ERROR") {
      return {
        code: error.code,
        message: "Service configuration is incomplete.",
        statusCode: error.statusCode,
      };
    }

    return {
      code: error.code,
      message: error.message,
      statusCode: error.statusCode,
      ...(error.details && error.details.length > 0 ? { details: error.details } : {}),
    };
  }

  return {
    code: "INTERNAL_ERROR",
    message: "An unexpected internal error occurred.",
    statusCode: 500,
  };
}
