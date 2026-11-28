// Scoped API keys + attack protection helpers.
//  - pk_live_… (publishable): read-only — verify-payment, payment-link status,
//    formats, SSE. Can NEVER ingest, sync, or create links. Rate limit 30/min.
//  - sk_live_… (secret): server-side ONLY, full scope. Never embed in an app/APK.
// Both are stored only as SHA-256 hashes. The secret key is ALSO stored
// AES-256-GCM encrypted (key derived from JWT_SECRET) so the server can verify
// HMAC replay signatures — the plaintext is never logged.
// Replay: secret POSTs may send X-PaySync-Timestamp + X-PaySync-Nonce +
// X-PaySync-Signature = HMAC-SHA256(secret, timestamp + "." + nonce + "." + rawBody).
// Server rejects timestamps >5 min old and replays of a nonce within 5 min.

import crypto from "crypto";
import type { User } from "./store";
import { sha256 } from "./store";
import { jwtSecret } from "./auth";

export type KeyScope = "pk" | "sk";

export function generateScopedKey(type: KeyScope): { key: string; prefix: string } {
  const key = `${type === "pk" ? "pk" : "sk"}_live_${crypto.randomBytes(32).toString("hex")}`;
  return { key, prefix: key.slice(0, 12) };
}

function encKey(): Buffer {
  return crypto.createHash("sha256").update(jwtSecret()).digest();
}
export function encryptKeyMaterial(secret: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const enc = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return `${iv.toString("hex")}:${c.getAuthTag().toString("hex")}:${enc.toString("hex")}`;
}
export function decryptKeyMaterial(stored: string | null): string | null {
  if (!stored) return null;
  try {
    const [iv, tag, data] = stored.split(":");
    const d = crypto.createDecipheriv("aes-256-gcm", encKey(), Buffer.from(iv, "hex"));
    d.setAuthTag(Buffer.from(tag, "hex"));
    return Buffer.concat([d.update(Buffer.from(data, "hex")), d.final()]).toString("utf8");
  } catch { return null; }
}

export function resolveApiKey(users: User[], key: string): { user: User; scope: KeyScope } | null {
  if (!key) return null;
  const h = sha256(key);
  for (const u of users) {
    if (u.publishableKeyHash === h) return { user: u, scope: "pk" };
    if (u.secretKeyHash === h || u.apiKeyHash === h) return { user: u, scope: "sk" };
  }
  return null;
}

export function scopeForbiddenResponse(scope: KeyScope, needed: string) {
  return new Response(
    JSON.stringify({
      error: "SCOPE_FORBIDDEN",
      message: `This endpoint requires a secret key (sk_live_…). You used a publishable key (pk_live_…), which is read-only and can never ${needed}. Create links / ingest only from your server with the secret key.`,
    }),
    { status: 403, headers: { "Content-Type": "application/json" } }
  );
}

// --- Bad-auth lock: 20 bad auth attempts in 10 min => that key hash is blocked 10 min ---
const badAuth = new Map<string, { count: number; windowStart: number; blockedUntil: number }>();
export function recordBadAuth(key: string): void {
  const h = sha256(key || "empty");
  const now = Date.now();
  const b = badAuth.get(h);
  if (!b || now - b.windowStart > 10 * 60_000) { badAuth.set(h, { count: 1, windowStart: now, blockedUntil: 0 }); return; }
  b.count++;
  if (b.count >= 20) b.blockedUntil = now + 10 * 60_000;
}
export function isKeyBlocked(key: string): boolean {
  const b = badAuth.get(sha256(key || "empty"));
  return !!b && Date.now() < b.blockedUntil;
}

// --- Replay protection (in-memory nonce store, 5-min window) ---
const nonces = new Map<string, number>();
export function checkReplay(req: Request, rawBody: string, secretKeyRaw: string | null): { ok: boolean; error?: string } {
  const ts = req.headers.get("x-paysync-timestamp");
  const nonce = req.headers.get("x-paysync-nonce");
  const sig = req.headers.get("x-paysync-signature");
  // Optional: only enforced when the client sends the headers.
  if (!ts && !nonce && !sig) return { ok: true };
  if (!ts || !nonce || !sig) return { ok: false, error: "Incomplete replay-protection headers: send X-PaySync-Timestamp, X-PaySync-Nonce and X-PaySync-Signature together." };
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > 300)
    return { ok: false, error: "Timestamp is older than 5 minutes or invalid — check the server clock." };
  const now = Date.now();
  for (const [k, v] of nonces) if (now - v > 5 * 60_000) nonces.delete(k);
  if (nonces.has(nonce)) return { ok: false, error: "Replay detected: this nonce was already used." };
  if (!secretKeyRaw) return { ok: false, error: "Cannot verify signature for this key (legacy key without encrypted material). Rotate the secret key to enable replay protection." };
  const expected = crypto.createHmac("sha256", secretKeyRaw).update(`${ts}.${nonce}.${rawBody}`).digest("hex");
  let match = false;
  try { match = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig)); } catch { match = false; }
  if (!match) return { ok: false, error: "Invalid signature." };
  nonces.set(nonce, now);
  return { ok: true };
}

// --- Allowlist enforcement (only when the user configured one) ---
export function allowlistError(req: Request, user: User): string | null {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  if (user.allowedIps?.length && ip && !user.allowedIps.includes(ip))
    return "Your IP is not in this account's IP allowlist.";
  const origin = req.headers.get("origin") || "";
  if (user.allowedOrigins?.length && origin && !user.allowedOrigins.includes(origin))
    return "Your origin is not in this account's allowed-origins list.";
  return null;
}
