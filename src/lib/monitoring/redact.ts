const SENSITIVE_KEY_PATTERN =
  /(token|secret|password|pass|otp|verification[-_]?code|auth[-_]?code|challenge|session[-_]?id|api[-_]?key|service[-_]?role|authorization|cookie|set[-_]?cookie|smtp[-_]?(?:user|pass|host)|private[-_]?key|client[-_]?secret|dsn|^(?:email|phone|mobile|full[-_]?name|ip[-_]?address|client[-_]?ip)$)/i;

const EXPLICIT_MASKED_KEY_PATTERN = /^masked[A-Z]/;

/**
 * Scrubs inline credentials, Bearer tokens, and raw credentialed URLs inside strings.
 */
export function scrubSensitiveString(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]")
    .replace(/(https?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi, "$1[REDACTED]:[REDACTED]@")
    .replace(
      /([?&](?:token|otp|code|secret|apikey|api_key|key)=)[^&\s]+/gi,
      "$1[REDACTED]",
    );
}

/**
 * Recursively masks values associated with sensitive key names or credentialed strings
 * before logging or transmitting telemetry/monitoring events.
 */
export function redactSensitiveFields(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return scrubSensitiveString(value);
  }

  if (typeof value !== "object") {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubSensitiveString(value.message),
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveFields(item, depth + 1));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!EXPLICIT_MASKED_KEY_PATTERN.test(key) && SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = "[REDACTED]";
    } else {
      sanitized[key] = redactSensitiveFields(entry, depth + 1);
    }
  }
  return sanitized;
}
