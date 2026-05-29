interface Bucket {
  tokens: number;
  lastRefill: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const map = new Map<string, Bucket>();

function getBucket(ip: string): Bucket {
  const now = Date.now();
  const b = map.get(ip);
  if (!b || now - b.lastRefill >= WINDOW_MS) {
    return { tokens: MAX_REQUESTS, lastRefill: now };
  }
  return b;
}

export function checkRateLimit(ip: string): boolean {
  const bucket = getBucket(ip);
  const now = Date.now();
  const elapsed = now - bucket.lastRefill;
  const refill = Math.floor(elapsed / WINDOW_MS) * MAX_REQUESTS;
  bucket.tokens = Math.min(MAX_REQUESTS, bucket.tokens + refill);
  bucket.lastRefill = now;

  if (bucket.tokens <= 0) return false;
  bucket.tokens--;
  map.set(ip, bucket);

  if (map.size > 100) {
    const cutoff = now - WINDOW_MS * 2;
    for (const [key, b] of map) {
      if (b.lastRefill < cutoff) map.delete(key);
    }
  }

  return true;
}
