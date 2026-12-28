export interface RetryPolicyOptions {
  readonly maxAttempts?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly timeoutMs?: number;
  readonly jitterRatio?: number;
  readonly sleepImpl?: (ms: number) => Promise<void>;
  readonly shouldRetry?: (error: unknown, attempt: number) => boolean;
}

export interface RetryExecutionResult<T> {
  readonly value: T;
  readonly attempts: number;
}

export function calculateExponentialBackoffMs(params: {
  attempt: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitterRatio?: number;
  randomFn?: () => number;
}): number {
  const safeAttempt = Math.max(1, params.attempt);
  const rawDelay = Math.min(
    params.maxDelayMs,
    params.baseDelayMs * 2 ** (safeAttempt - 1),
  );
  const ratio = Math.max(0, Math.min(0.5, params.jitterRatio ?? 0.15));
  if (ratio === 0) {
    return Math.round(rawDelay);
  }
  const rng = params.randomFn ? params.randomFn() : Math.random();
  const offset = (rng * 2 - 1) * ratio * rawDelay;
  return Math.max(1, Math.round(rawDelay + offset));
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithTimeout<T>(
  task: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timerId = setTimeout(() => {
      const timeoutErr = new Error(`Operation timed out after ${timeoutMs}ms.`);
      controller.abort(timeoutErr);
      reject(timeoutErr);
    }, timeoutMs);
  });

  try {
    return await Promise.race([task(controller.signal), timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

/**
 * Executes an async job step with bounded retries, exponential backoff, jitter,
 * and strict per-attempt timeout enforcement.
 */
export async function withRetry<T>(
  operation: (context: { attempt: number; signal: AbortSignal }) => Promise<T>,
  options: RetryPolicyOptions = {},
): Promise<RetryExecutionResult<T>> {
  const maxAttempts = Math.min(Math.max(options.maxAttempts ?? 3, 1), 10);
  const baseDelayMs = Math.max(options.baseDelayMs ?? 300, 1);
  const maxDelayMs = Math.max(options.maxDelayMs ?? 15_000, baseDelayMs);
  const timeoutMs = Math.max(options.timeoutMs ?? 20_000, 50);
  const sleep = options.sleepImpl ?? defaultSleep;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const value = await runWithTimeout(
        (signal) => operation({ attempt, signal }),
        timeoutMs,
      );
      return { value, attempts: attempt };
    } catch (error) {
      lastError = error;
      const retryAllowed =
        attempt < maxAttempts &&
        (options.shouldRetry ? options.shouldRetry(error, attempt) : true);

      if (!retryAllowed) {
        break;
      }

      const waitMs = calculateExponentialBackoffMs({
        attempt,
        baseDelayMs,
        maxDelayMs,
        jitterRatio: options.jitterRatio,
      });
      await sleep(waitMs);
    }
  }

  throw lastError;
}
