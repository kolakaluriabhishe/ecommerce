/**
 * Lightweight in-memory sliding-window rate limiter for single-instance / edge protection,
 * complemented by Supabase Auth rate limits and DB-backed checks for sensitive endpoints.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const current = buckets.get(params.key);

  if (!current || current.resetAt <= now) {
    buckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= params.limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
