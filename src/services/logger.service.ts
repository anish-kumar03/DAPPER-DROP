import "server-only";

import { redactSensitiveFields } from "@/lib/monitoring/redact";

export type LogLevel = "debug" | "info" | "warn" | "error";

export { redactSensitiveFields };

function writeLog(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>,
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    service: "dapper-drop",
    message,
    ...(context ? { context: redactSensitiveFields(context) } : {}),
  };

  const serialized = JSON.stringify(payload);
  if (level === "error") {
    console.error(serialized);
    return;
  }
  if (level === "warn") {
    console.warn(serialized);
    return;
  }
  console.info(serialized);
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) =>
    writeLog("debug", message, context),
  info: (message: string, context?: Record<string, unknown>) =>
    writeLog("info", message, context),
  warn: (message: string, context?: Record<string, unknown>) =>
    writeLog("warn", message, context),
  error: (message: string, context?: Record<string, unknown>) =>
    writeLog("error", message, context),
};
