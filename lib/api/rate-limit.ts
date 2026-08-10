import { rateLimit, type RateLimitResult } from "@/lib/rate-limit/limiter";
import { RateLimited } from "./errors";

export interface ApiRateLimitOptions {
  windowSeconds?: number;
  max?: number;
  userId?: string;
}

/** Best-effort client IP extraction honoring common proxy headers. */
export function ipFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Enforce per-IP (and optionally per-user) API rate limits. Throws a 429
 * ApiError carrying the Retry-After value when any bucket is exceeded.
 */
export async function assertRateLimit(
  request: Request,
  scope: string,
  options: ApiRateLimitOptions = {}
): Promise<void> {
  const { windowSeconds, max, userId } = options;
  const checks: RateLimitResult[] = [
    await rateLimit(`ip:${ipFromRequest(request)}:${scope}`, {
      keyPrefix: "rl:api",
      windowSeconds,
      max,
    }),
  ];

  if (userId) {
    checks.push(
      await rateLimit(`user:${userId}:${scope}`, {
        keyPrefix: "rl:api",
        windowSeconds,
        max,
      })
    );
  }

  const failed = checks.find((result) => !result.success);
  if (failed) {
    const retryAfter = Math.max(0, Math.ceil((failed.resetAt - Date.now()) / 1000));
    throw RateLimited(retryAfter);
  }
}

/**
 * Per-user rate limit for server actions (no Request object available).
 * Throws a 429 ApiError when the budget is exceeded.
 */
export async function assertActionRateLimit(
  userId: string,
  scope: string,
  options: { windowSeconds?: number; max?: number } = {}
): Promise<void> {
  const { windowSeconds, max } = options;
  const result = await rateLimit(`user:${userId}:${scope}`, {
    keyPrefix: "rl:action",
    windowSeconds,
    max,
  });
  if (!result.success) {
    const retryAfter = Math.max(0, Math.ceil((result.resetAt - Date.now()) / 1000));
    throw RateLimited(retryAfter);
  }
}
