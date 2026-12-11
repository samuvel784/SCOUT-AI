interface Bucket {
  tokens: number;
  lastRefill: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const map = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Simple token-bucket limiter. Note: serverless deployments may run several
 * instances, so this is a best-effort per-instance guard, not a global quota.
 */
export function checkRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const bucket = map.get(ip) || { tokens: MAX_REQUESTS, lastRefill: now };

  const elapsed = now - bucket.lastRefill;
  const refill = Math.floor(elapsed / WINDOW_MS) * MAX_REQUESTS;
  if (refill > 0) {
    bucket.tokens = Math.min(MAX_REQUESTS, bucket.tokens + refill);
    bucket.lastRefill = now;
  }

  if (bucket.tokens <= 0) {
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - elapsed) / 1000));
    map.set(ip, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.tokens -= 1;
  map.set(ip, bucket);

  if (map.size > 200) {
    const cutoff = now - WINDOW_MS * 2;
    for (const [key, b] of map) {
      if (b.lastRefill < cutoff) map.delete(key);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
