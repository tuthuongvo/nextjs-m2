/**
 * In-memory limiters for a single dev server instance.
 *
 * There is deliberately no IP-based limiting: X-Forwarded-For is
 * client-controlled and no trusted proxy supplies a real client IP here.
 * IP rate limiting belongs at the edge (Vercel Firewall, nginx limit_req).
 *
 * Two primitives:
 * - Fixed-window counters keyed by account identifier (e.g. email). Used to
 *   throttle credential attacks without locking out legitimate users — call
 *   checkLimit() before work and bump() only on failure.
 * - A concurrency cap that bounds simultaneous in-flight work (e.g. Magento
 *   calls) without time-window lockouts.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const SWEEP_INTERVAL = 60_000;
let lastSweep = Date.now();

function sweep() {
  const now = Date.now();
  if (now - lastSweep < SWEEP_INTERVAL) return;
  lastSweep = now;
  for (const [k, v] of buckets) {
    if (v.resetAt <= now) buckets.delete(k);
  }
}

/** True while `key` is under `limit` hits in its current window. Does not count. */
export function checkLimit(key: string, limit: number): boolean {
  sweep();
  const b = buckets.get(key);
  if (!b || b.resetAt <= Date.now()) return true;
  return b.count < limit;
}

/** Record one hit against `key`. */
export function bump(key: string, windowMs: number) {
  sweep();
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    b.count += 1;
  }
}

/** Refund one hit — e.g. when the attempt never reached the upstream. */
export function unbump(key: string) {
  const b = buckets.get(key);
  if (b && b.count > 0) b.count -= 1;
}

/** Seconds until `key`'s current window resets, for Retry-After. */
export function retryAfterSec(key: string): number {
  const b = buckets.get(key);
  if (!b) return 0;
  return Math.max(1, Math.ceil((b.resetAt - Date.now()) / 1000));
}

/** Clear a key's counter (e.g. after a successful login). */
export function resetLimit(key: string) {
  buckets.delete(key);
}

const inFlight = new Map<string, number>();

/**
 * Acquire a concurrency slot. Returns a release function, or null when `key`
 * already has `max` requests in flight.
 */
export function acquireSlot(
  key: string,
  max: number
): (() => void) | null {
  const n = inFlight.get(key) ?? 0;
  if (n >= max) return null;
  inFlight.set(key, n + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const cur = inFlight.get(key) ?? 1;
    if (cur <= 1) inFlight.delete(key);
    else inFlight.set(key, cur - 1);
  };
}
