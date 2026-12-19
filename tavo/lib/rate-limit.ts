/**
 * Small in-memory sliding-window rate limiter.
 * Suitable for a single-instance deployment; swap for a shared store when
 * running multiple replicas (documented in the README).
 */

type Bucket = number[];

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

const MAX_BUCKETS = 10_000;

function sweep(now: number, windowMs: number) {
  if (now - lastSweep < 60_000 && buckets.size < MAX_BUCKETS) return;
  lastSweep = now;
  for (const [key, hits] of buckets) {
    const recent = hits.filter((t) => now - t < windowMs);
    if (recent.length === 0) buckets.delete(key);
    else buckets.set(key, recent);
  }
}

/** Returns true when the request is allowed, false when the limit is hit. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now, windowMs);
  const bucket = buckets.get(key) ?? [];
  const recent = bucket.filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  return true;
}

/** Test helper — clears all buckets. */
export function resetRateLimits(): void {
  buckets.clear();
}
