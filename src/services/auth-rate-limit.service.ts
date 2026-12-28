import "server-only";

interface RateLimitBucket {
  count: number;
  windowEndsAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const buckets = new Map<string, RateLimitBucket>();
const MAX_RATE_LIMIT_BUCKETS = 10_000;

export const AUTH_RATE_LIMITS = {
  RESEND_COOLDOWN_SECONDS: 60,
  OTP_SEND_TARGET_MAX: 5,
  OTP_SEND_IP_MAX: 15,
  OTP_VERIFY_TARGET_MAX: 6,
  OTP_VERIFY_IP_MAX: 20,
  WINDOW_SECONDS: 15 * 60,
} as const;

function cleanupExpiredBuckets(nowMs: number): void {
  if (buckets.size < 500) {
    return;
  }
  for (const [key, entry] of buckets.entries()) {
    if (entry.windowEndsAt <= nowMs) {
      buckets.delete(key);
    }
  }
  while (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    buckets.delete(oldestKey);
  }
}

export function consumeFixedWindowLimit(params: {
  key: string;
  maxRequests: number;
  windowSeconds: number;
  nowMs?: number;
}): RateLimitResult {
  const nowMs = params.nowMs ?? Date.now();
  cleanupExpiredBuckets(nowMs);

  const existing = buckets.get(params.key);
  if (!existing || existing.windowEndsAt <= nowMs) {
    const windowEndsAt = nowMs + params.windowSeconds * 1000;
    buckets.set(params.key, { count: 1, windowEndsAt });
    return {
      allowed: true,
      remaining: Math.max(0, params.maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= params.maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.windowEndsAt - nowMs) / 1000),
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - existing.count),
    retryAfterSeconds: 0,
  };
}

/**
 * Checks per-target resend cooldown + per-target and per-IP OTP send budgets.
 */
export function enforceOtpSendRateLimits(params: {
  targetKey: string;
  clientIp: string;
  nowMs?: number;
}): RateLimitResult {
  const nowMs = params.nowMs ?? Date.now();

  const cooldown = consumeFixedWindowLimit({
    key: `otp:cooldown:${params.targetKey}`,
    maxRequests: 1,
    windowSeconds: AUTH_RATE_LIMITS.RESEND_COOLDOWN_SECONDS,
    nowMs,
  });
  if (!cooldown.allowed) {
    return cooldown;
  }

  const targetBudget = consumeFixedWindowLimit({
    key: `otp:send:target:${params.targetKey}`,
    maxRequests: AUTH_RATE_LIMITS.OTP_SEND_TARGET_MAX,
    windowSeconds: AUTH_RATE_LIMITS.WINDOW_SECONDS,
    nowMs,
  });
  if (!targetBudget.allowed) {
    return targetBudget;
  }

  return consumeFixedWindowLimit({
    key: `otp:send:ip:${params.clientIp}`,
    maxRequests: AUTH_RATE_LIMITS.OTP_SEND_IP_MAX,
    windowSeconds: AUTH_RATE_LIMITS.WINDOW_SECONDS,
    nowMs,
  });
}

/**
 * Limits brute-force OTP guessing per verified identifier and client IP.
 */
export function enforceOtpVerifyRateLimits(params: {
  targetKey: string;
  clientIp: string;
  nowMs?: number;
}): RateLimitResult {
  const nowMs = params.nowMs ?? Date.now();

  const targetBudget = consumeFixedWindowLimit({
    key: `otp:verify:target:${params.targetKey}`,
    maxRequests: AUTH_RATE_LIMITS.OTP_VERIFY_TARGET_MAX,
    windowSeconds: AUTH_RATE_LIMITS.WINDOW_SECONDS,
    nowMs,
  });
  if (!targetBudget.allowed) {
    return targetBudget;
  }

  return consumeFixedWindowLimit({
    key: `otp:verify:ip:${params.clientIp}`,
    maxRequests: AUTH_RATE_LIMITS.OTP_VERIFY_IP_MAX,
    windowSeconds: AUTH_RATE_LIMITS.WINDOW_SECONDS,
    nowMs,
  });
}

export function enforcePublicApiRateLimit(params: {
  scope: string;
  clientIp: string;
  actorId?: string | null;
  maxRequests: number;
  windowSeconds: number;
  nowMs?: number;
}): RateLimitResult {
  const nowMs = params.nowMs ?? Date.now();
  const actorPart = params.actorId ? `:${params.actorId}` : "";
  return consumeFixedWindowLimit({
    key: `api:${params.scope}:${params.clientIp}${actorPart}`,
    maxRequests: params.maxRequests,
    windowSeconds: params.windowSeconds,
    nowMs,
  });
}

export function resetAuthRateLimitsForTests(): void {
  buckets.clear();
}
