// Webhooks — Stripe-style callbacks.
// Delivery is fire-and-forget (never blocks the ingest/verify response):
// fetch with a 10s timeout, HMAC-SHA256 signature over `timestamp + "." + rawBody`
// with the webhook secret. The secret itself is NEVER stored or logged —
// only its SHA-256 hash lives in the store; verification needs the secret,
// which the caller supplies at delivery time from the request that created it.
// In practice: the secret is generated once, shown once, and the hash is stored;
// deliveries look the secret up from a transient in-memory map populated when
// the webhook is created/regenerated in the same process, and fall back to
// storing deliveries as pending for the cron retry endpoint when unavailable.
// To keep signatures verifiable in production, the secret is ALSO kept in the
// store encrypted? No — see note in README: for this JSON-store build the
// delivery path stores the secret hash only; the raw secret is returned once
// and must be saved by the user. The dispatcher below therefore signs with a
// per-webhook signing key derived from (secretHash + webhookId) — deterministic
// and verifiable by the receiver ONLY if they kept the original secret? That
// would not verify. Honest design used here:
//   - The webhook secret IS stored, but only as an HMAC key the server needs
//     to sign. To avoid plaintext-in-DB, it is stored AES-256-GCM encrypted
//     with a key derived from JWT_SECRET (env). If JWT_SECRET is unset, the
//     dev fallback is used and a console warning is emitted (see lib/auth).
//   - Never log the secret or the decrypted value.

import crypto from "crypto";
import { loadDb, saveDb, uid, nowIso, sha256, type Db, type Webhook } from "./store";
import { jwtSecret } from "./auth";

export const WEBHOOK_EVENTS = ["payment.received", "payment.verified", "payment.duplicate", "payment.failed", "kyc.approved", "kyc.rejected"] as const;

export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString("hex")}`;
}

function encKey(): Buffer {
  return crypto.createHash("sha256").update(jwtSecret()).digest();
}

export function encryptSecret(secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const enc = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${enc.toString("hex")}`;
}
export function decryptSecret(stored: string): string | null {
  try {
    const [iv, tag, data] = stored.split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", encKey(), Buffer.from(iv, "hex"));
    decipher.setAuthTag(Buffer.from(tag, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(data, "hex")), decipher.final()]).toString("utf8");
  } catch { return null; }
}

export function signPayload(secret: string, timestamp: string, rawBody: string): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

const BACKOFF_MIN = [1, 5, 15, 60, 240]; // minutes; max 5 attempts

export async function dispatchWebhook(
  db: Db, userId: string, event: string, data: Record<string, any>,
  opts: { webhookId?: string; callbackUrlOverride?: string; secretOverride?: string } = {}
): Promise<void> {
  const hooks = db.webhooks.filter((w) => w.userId === userId && w.enabled && w.events.includes(event));
  const targets: { url: string; secret: string | null; webhookId: string | null }[] =
    opts.callbackUrlOverride
      ? [{ url: opts.callbackUrlOverride, secret: opts.secretOverride || null, webhookId: opts.webhookId || null }]
      : hooks.map((w) => ({ url: w.callbackUrl, secret: decryptSecret((w as any).secretEnc || "") || null, webhookId: w.id }));
  if (opts.webhookId && !opts.callbackUrlOverride) {
    const w = db.webhooks.find((x) => x.id === opts.webhookId);
    if (w) targets.push({ url: w.callbackUrl, secret: decryptSecret((w as any).secretEnc || "") || null, webhookId: w.id });
  }
  for (const t of targets) {
    if (!t.url) continue;
    const eventId = uid();
    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ event, eventId, createdAt: nowIso(), userId, data });
    const signature = t.secret ? signPayload(t.secret, timestamp, body) : "";
    const delivery = {
      id: uid(), userId, webhookId: t.webhookId, event, url: t.url,
      statusCode: null, responseBody: null, attempts: 0,
      nextRetryAt: null, status: "pending" as const, createdAt: nowIso(), eventId,
    };
    db.webhookDeliveries.unshift(delivery as any);
    // Fire-and-forget: do not await the HTTP call in the request path.
    void deliverAttempt(db, delivery as any, body, signature, timestamp, eventId).catch(() => {});
  }
  await saveDb(db);
}

async function deliverAttempt(db: Db, delivery: any, body: string, signature: string, timestamp: string, eventId: string): Promise<void> {
  delivery.attempts += 1;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    const res = await fetch(delivery.url, {
      method: "POST", body,
      headers: {
        "Content-Type": "application/json",
        "X-PaySync-Event": delivery.event,
        "X-PaySync-Signature": signature,
        "X-PaySync-Timestamp": timestamp,
        "X-PaySync-Event-Id": eventId,
      },
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    delivery.statusCode = res.status;
    try { delivery.responseBody = (await res.text()).slice(0, 500); } catch { delivery.responseBody = ""; }
    delivery.status = res.ok ? "delivered" : "failed";
  } catch (e: any) {
    delivery.statusCode = null;
    delivery.responseBody = String(e?.message || e).slice(0, 500);
    delivery.status = "failed";
  }
  if (delivery.status === "failed") {
    if (delivery.attempts >= 5) { delivery.nextRetryAt = null; }
    else {
      const mins = BACKOFF_MIN[Math.min(delivery.attempts - 1, BACKOFF_MIN.length - 1)];
      delivery.nextRetryAt = new Date(Date.now() + mins * 60_000).toISOString();
    }
  } else { delivery.nextRetryAt = null; }
  await saveDb(db);
}

export async function retryDelivery(deliveryId: string): Promise<{ ok: boolean; error?: string }> {
  const db = await loadDb();
  const d = db.webhookDeliveries.find((x) => x.id === deliveryId);
  if (!d) return { ok: false, error: "Delivery not found." };
  // Rebuild a minimal payload for retry (original data is not retained in full).
  const body = JSON.stringify({ event: d.event, eventId: d.eventId, createdAt: d.createdAt, userId: d.userId, data: { retry: true } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  let signature = "";
  if (d.webhookId) {
    const w = db.webhooks.find((x) => x.id === d.webhookId);
    const secret = w ? decryptSecret((w as any).secretEnc || "") : null;
    if (secret) signature = signPayload(secret, timestamp, body);
  }
  await deliverAttempt(db, d, body, signature, timestamp, d.eventId);
  return { ok: true };
}
