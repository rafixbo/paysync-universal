// Simple in-memory token bucket per (key/IP + route group).
// 60/min ingest, 120/min verify on /api/v1/*. Returns 429 + Retry-After.
// Note: in-memory means limits reset on redeploy / per serverless instance —
// good enough for abuse dampening; use a shared store if you scale out.

type Bucket = { count: number; windowStart: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs = 60_000): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now });
    return { ok: true, retryAfter: 0 };
  }
  if (b.count >= limit) {
    const retryAfter = Math.ceil((b.windowStart + windowMs - now) / 1000);
    return { ok: false, retryAfter: Math.max(retryAfter, 1) };
  }
  b.count++;
  return { ok: true, retryAfter: 0 };
}

export function rateKey(req: Request, apiKey: string | null): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
  return `${apiKey || ip}`;
}

export function tooMany(retryAfter: number) {
  return new Response(JSON.stringify({ error: "Rate limit exceeded. Slow down and retry.", code: "RATE_LIMITED" }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": String(retryAfter) },
  });
}
