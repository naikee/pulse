import { getCache } from "@/lib/cache";

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

interface LimiterOptions {
  windowSeconds?: number;
  max?: number;
  keyPrefix?: string;
}

/**
 * Fixed-window rate limiter over the shared cache (Redis in prod, memory in dev).
 * Buckets are derived from `floor(now / window)` so limits reset on the window
 * boundary. Returns the remaining budget and the epoch (ms) of the next reset.
 */
export async function rateLimit(
  identifier: string,
  { windowSeconds = 60, max = 60, keyPrefix = "rl" }: LimiterOptions = {}
): Promise<RateLimitResult> {
  const store = getCache();
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = `${keyPrefix}:${identifier}:${bucket}`;
  const count = await store.incr(key);
  if (count === 1) await store.expire(key, windowSeconds + 1);
  const resetAt = (bucket + 1) * windowSeconds * 1000;
  return {
    success: count <= max,
    limit: max,
    remaining: Math.max(0, max - count),
    resetAt,
  };
}

export async function isRateLimited(
  identifier: string,
  options?: LimiterOptions
): Promise<boolean> {
  return !(await rateLimit(identifier, options)).success;
}