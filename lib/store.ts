// PaySync JSON document store.
// Adapters: (a) local file data/db.json in dev (gitignored),
// (b) Vercel Blob (@vercel/blob) when BLOB_READ_WRITE_TOKEN is set,
// (c) in-memory fallback (e.g. Vercel without Blob — data resets on redeploy).
// Seed runs ONCE, only when the store is empty. No Prisma / Supabase / DB creds.
// Amounts: amountTk is a string ("500.00") + amountPaisa is an int — never floats.

import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

export type KycStatus = "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
export type KycData = {
  fullName: string; phone: string; nidNumber: string; dateOfBirth: string;
  address: string; submittedAt: string; reviewedAt: string | null; reviewNote: string | null;
} | null;
export type User = {
  id: string; email: string; passwordHash: string; name: string; phone: string;
  apiKeyHash: string | null; apiKeyPrefix: string | null;
  // Scoped API keys (see lib/keys.ts):
  //  - publishableKeyHash/prefix: pk_live_… — read-only, safe to embed in an app.
  //  - secretKeyHash/prefix + secretKeyEnc: sk_live_… — server-side only, full scope.
  //  - apiKeyHash/prefix (legacy): treated as a secret key.
  publishableKeyHash: string | null; publishableKeyPrefix: string | null;
  secretKeyHash: string | null; secretKeyPrefix: string | null; secretKeyEnc: string | null;
  allowedOrigins: string[]; allowedIps: string[]; keyBlockedUntil: string | null;
  isAdmin: boolean; isDisabled: boolean; createdAt: string;
  // KYC (mandatory gate): first user (admin) is auto-APPROVED and exempt.
  // NID number is stored as text and NEVER logged.
  kycStatus: KycStatus; kyc: KycData;
};
export type PaymentMethod = {
  id: string; slug: string; name: string; colour: string;
  senderHints: string[]; enabled: boolean; createdAt: string;
};
export type MessageFormat = {
  id: string; methodSlug: string; name: string; senderContains: string;
  bodyContains: string; regex: string; exampleSms: string;
  priority: number; enabled: boolean;
};
export type Tx = {
  id: string; userId: string; methodSlug: string; trxId: string;
  senderNumber: string; amountTk: string; amountPaisa: number;
  balance: string | null; rawSms: string | null; receivedAt: string;
  createdAt: string; source: string;
};
export type Webhook = {
  id: string; userId: string; callbackUrl: string;
  secretHash: string; // SHA-256 of secret (for display/rotation checks)
  secretEnc: string; // secret AES-256-GCM encrypted with a key derived from JWT_SECRET — needed to sign deliveries; never logged
  events: string[]; enabled: boolean; createdAt: string;
};
export type WebhookDelivery = {
  id: string; userId: string; webhookId: string | null; event: string; url: string;
  statusCode: number | null; responseBody: string | null; attempts: number;
  nextRetryAt: string | null; status: "delivered" | "failed" | "pending"; createdAt: string; eventId: string;
};
export type PaymentLinkType = "ONE_TIME" | "DONATION" | "SUBSCRIPTION" | "INVOICE" | "PRODUCT" | "FLEXIBLE";
export type PaymentLink = {
  id: string; userId: string;
  type: PaymentLinkType; // default ONE_TIME for links created before types existed
  title: string; description: string;
  methodSlug: string; amountTk: string; amountPaisa: number;
  status: "active" | "paid" | "expired" | "cancelled" | "overdue" | "out_of_stock";
  successUrl: string | null; cancelUrl: string | null; callbackUrl: string | null;
  expiresAt: string | null; metadata: Record<string, string>;
  paidTrxId: string | null; paidTransactionId: string | null; paidAt: string | null;
  createdAt: string;
  // DONATION
  minAmountTk: string | null; suggestedAmounts: number[];
  // SUBSCRIPTION
  interval: "weekly" | "monthly" | "yearly" | null; cycleNumber: number; nextDueAt: string | null;
  paymentsCount: number;
  // INVOICE
  invoiceNo: string | null; customerName: string | null; customerEmail: string | null; customerPhone: string | null;
  dueDate: string | null; lineItems: { label: string; amountTk: string }[];
  // PRODUCT
  productName: string | null; stock: number | null; soldCount: number;
  // Common
  maxPayments: number | null; enabled: boolean;
};
export type Db = {
  users: User[]; paymentMethods: PaymentMethod[];
  messageFormats: MessageFormat[]; transactions: Tx[];
  webhooks: Webhook[]; webhookDeliveries: WebhookDelivery[]; paymentLinks: PaymentLink[];
};

const FILE_PATH = path.join(process.cwd(), "data", "db.json");
const BLOB_KEY = "paysync/db.json";
let mem: Db | null = null;

export function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString("hex");
}
export function nowIso(): string { return new Date().toISOString(); }
export function sha256(s: string): string { return crypto.createHash("sha256").update(s).digest("hex"); }

export function seedDb(): Db {
  const t = nowIso();
  return {
    users: [],
    paymentMethods: [
      { id: uid(), slug: "bkash", name: "bKash", colour: "#E2136E", senderHints: ["bKash", "16247"], enabled: true, createdAt: t },
      { id: uid(), slug: "nagad", name: "Nagad", colour: "#F6921E", senderHints: ["Nagad", "16167"], enabled: true, createdAt: t },
      { id: uid(), slug: "rocket", name: "Rocket", colour: "#8C3494", senderHints: ["Rocket", "16216"], enabled: true, createdAt: t },
    ],
    messageFormats: [
      {
        id: uid(), methodSlug: "bkash", name: "bKash — money received", senderContains: "bKash",
        bodyContains: "You have received Tk",
        // Tolerant of commas/decimals. Requires amount, sender, TrxID; balance optional.
        regex: "You have received Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s*from\\s*(?<sender>01[3-9]\\d{8})[\\s\\S]*?TrxID\\s*:?\\s*(?<trxId>[A-Za-z0-9]+)(?:[\\s\\S]*?Balance Tk\\s*(?<balance>[\\d,]+(?:\\.\\d{1,2})?))?",
        exampleSms: "You have received Tk 500.00 from 01712345678. Ref Payment for course. TrxID 9AB1234567. Balance Tk 1,250.50.",
        priority: 10, enabled: true,
      },
      {
        id: uid(), methodSlug: "nagad", name: "Nagad — money received", senderContains: "Nagad",
        bodyContains: "You have received Tk",
        // NOTE: Nagad wording varies by message type — this is a plausible
        // received-money format. It is editable/testable in Admin > Message Formats.
        // If Nagad changes wording, edit the regex + example there — no code change needed.
        regex: "You have received Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s*from\\s*(?<sender>01[3-9]\\d{8})[\\s\\S]*?TrxID\\s*:?\\s*(?<trxId>[A-Za-z0-9]+)(?:[\\s\\S]*?(?:balance|Balance)(?: is)? Tk\\s*(?<balance>[\\d,]+(?:\\.\\d{1,2})?))?",
        exampleSms: "You have received Tk 1,000.00 from 01812345678. TrxID: NAGAD123456. Your Nagad balance is Tk 2,500.00.",
        priority: 10, enabled: true,
      },
      {
        id: uid(), methodSlug: "rocket", name: "Rocket — money received", senderContains: "Rocket",
        bodyContains: "received Tk",
        // NOTE: Rocket (DBBL) SMS wording also varies — plausible received format,
        // editable/testable in Admin. Verify against a real Rocket SMS before relying on it.
        regex: "You have received Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s*from\\s*(?<sender>01[3-9]\\d{8})[\\s\\S]*?TrxID\\s*:?\\s*(?<trxId>[A-Za-z0-9]+)(?:[\\s\\S]*?Balance Tk\\s*(?<balance>[\\d,]+(?:\\.\\d{1,2})?))?",
        exampleSms: "You have received Tk 750.00 from 01912345678. TrxID RKT987654321. Balance Tk 3,000.00. - Rocket",
        priority: 10, enabled: true,
      },
    ],
    transactions: [],
    webhooks: [],
    webhookDeliveries: [],
    paymentLinks: [],
  };
}

async function blobGet(): Promise<Db | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  try {
    // Private store: NEVER fetch list()'s downloadUrl — it returns 403
    // (proven 2026-11-28: every cold instance then re-seeded and WIPED the
    // live DB, which is why accounts/links kept vanishing). The v2 API
    // `get()` reads a private blob with the token and works.
    const { get } = await import("@vercel/blob");
    const g = await get(BLOB_KEY, { access: "private" });
    const text = await new Response(g.stream).text();
    const parsed = JSON.parse(text) as Db;
    if (!parsed || !Array.isArray(parsed.users)) return null;
    return parsed;
  } catch (e) {
    // BlobNotFoundError (no blob yet) and real read failures both land here;
    // loadDb() tells them apart via blobExists() before ever seeding.
    console.warn("[paysync] Blob read failed:", (e as Error).message);
    return null;
  }
}

async function blobExists(): Promise<boolean> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false;
  try {
    const { list } = await import("@vercel/blob");
    const { blobs } = await list({ prefix: BLOB_KEY });
    return blobs.some((b: any) => b.pathname === BLOB_KEY);
  } catch { return false; }
}

async function blobPut(db: Db): Promise<boolean> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false;
  try {
    const { put } = await import("@vercel/blob");
    // allowOverwrite is REQUIRED: @vercel/blob v2 refuses to overwrite an
    // existing blob by default ("This blob already exists"). Without it,
    // the FIRST save (seed) worked but EVERY later save failed silently —
    // signups returned 200 yet never persisted (proven in live logs
    // 2026-11-28 18:41: two failed signup saves).
    await put(BLOB_KEY, JSON.stringify(db), { access: "private", addRandomSuffix: false, allowOverwrite: true });
    return true;
  } catch (e) {
    console.warn("[paysync] Blob write failed:", (e as Error).message);
    return false;
  }
}

export async function loadDb(): Promise<Db> {
  // On Vercel (Blob configured): ALWAYS read fresh from Blob. Serverless
  // runs many instances, each with its own in-memory `mem` — a stale cached
  // copy hides users/links saved by another instance, which made real
  // accounts fail login with "wrong password". Local dev (no Blob) keeps
  // the in-memory shortcut.
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const fromBlob = await blobGet();
    if (fromBlob && fromBlob.users) { mem = normaliseDb(fromBlob); return mem; }
    if (mem) return mem; // Blob temporarily unreadable — use last known copy
    // CRITICAL: if a blob EXISTS but could not be read, NEVER seed over it —
    // that wiped every account/link on cold starts (2026-11-28). Fail loudly
    // instead so the request retries; seed only when no blob exists at all.
    if (await blobExists())
      throw new Error("PaySync database is temporarily unavailable — please retry. (Blob read failed; refusing to re-seed over existing data.)");
  } else if (mem) return mem;
  // 2) Local file
  try {
    const raw = await fs.readFile(FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Db;
    if (parsed && Array.isArray(parsed.users)) { mem = normaliseDb(parsed); return mem; }
  } catch { /* no file yet */ }
  // 3) Seed once
  mem = seedDb();
  await saveDb(mem);
  return mem;
}

export async function saveDb(db: Db): Promise<void> {
  mem = db;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    if (await blobPut(db)) return;
  }
  try {
    await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
    await fs.writeFile(FILE_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // Serverless / read-only FS: in-memory only. Set BLOB_READ_WRITE_TOKEN for persistence.
  }
}

// Helpers
export function findUserByApiKey(db: Db, apiKey: string): User | null {
  if (!apiKey) return null;
  const h = sha256(apiKey);
  return db.users.find((u) => u.apiKeyHash === h && !u.isDisabled) || null;
}
export function publicUser(u: User) {
  // Never expose kyc.nidNumber to the client except to the owner/admin via
  // the KYC queue — publicUser intentionally omits the full KYC object.
  // Callers that need KYC detail use the dedicated endpoints below.
  return { id: u.id, email: u.email, name: u.name, phone: u.phone, apiKeyPrefix: u.apiKeyPrefix, publishableKeyPrefix: u.publishableKeyPrefix ?? null, secretKeyPrefix: u.secretKeyPrefix ?? u.apiKeyPrefix ?? null, isAdmin: u.isAdmin, isDisabled: u.isDisabled, createdAt: u.createdAt, kycStatus: u.kycStatus ?? "NOT_SUBMITTED", kycReviewNote: u.kyc?.reviewNote ?? null };
}
export function kycForOwner(u: User) {
  if (!u.kyc) return null;
  const { nidNumber, ...rest } = u.kyc as any;
  // Owner sees a masked NID only.
  return { ...rest, nidNumberMasked: nidNumber ? `****${String(nidNumber).slice(-4)}` : null };
}
// Admin-only view (full KYC incl. NID) — only ever returned from admin routes.
export function kycForAdmin(u: User) {
  return u.kyc ? { ...u.kyc, kycStatus: u.kycStatus } : { kycStatus: u.kycStatus };
}
// Normalise users loaded from an older store (pre-KYC) so the gate is safe:
// missing kycStatus defaults to NOT_SUBMITTED (admins are auto-approved below).
export function normaliseDb(db: Db): Db {
  (db as any).webhooks = Array.isArray((db as any).webhooks) ? (db as any).webhooks : [];
  (db as any).webhookDeliveries = Array.isArray((db as any).webhookDeliveries) ? (db as any).webhookDeliveries : [];
  (db as any).paymentLinks = Array.isArray((db as any).paymentLinks) ? (db as any).paymentLinks : [];
  // Normalise payment links created before link types existed -> ONE_TIME.
  (db as any).paymentLinks = (db as any).paymentLinks.map((l: any) => ({
    minAmountTk: l.minAmountTk ?? null, suggestedAmounts: l.suggestedAmounts ?? [],
    interval: l.interval ?? null, cycleNumber: l.cycleNumber ?? 0, nextDueAt: l.nextDueAt ?? null, paymentsCount: l.paymentsCount ?? 0,
    invoiceNo: l.invoiceNo ?? null, customerName: l.customerName ?? null, customerEmail: l.customerEmail ?? null, customerPhone: l.customerPhone ?? null,
    dueDate: l.dueDate ?? null, lineItems: l.lineItems ?? [],
    productName: l.productName ?? null, stock: l.stock ?? null, soldCount: l.soldCount ?? 0,
    maxPayments: l.maxPayments ?? null, enabled: l.enabled !== false, ...l, type: l.type || "ONE_TIME",
  }));
  db.users = db.users.map((u: any) => {
    u.publishableKeyHash = u.publishableKeyHash ?? null;
    u.publishableKeyPrefix = u.publishableKeyPrefix ?? null;
    u.secretKeyHash = u.secretKeyHash ?? u.apiKeyHash ?? null;
    u.secretKeyPrefix = u.secretKeyPrefix ?? u.apiKeyPrefix ?? null;
    u.secretKeyEnc = u.secretKeyEnc ?? null;
    u.allowedOrigins = Array.isArray(u.allowedOrigins) ? u.allowedOrigins : [];
    u.allowedIps = Array.isArray(u.allowedIps) ? u.allowedIps : [];
    u.keyBlockedUntil = u.keyBlockedUntil ?? null;
    if (!u.kycStatus) {
      u.kycStatus = u.isAdmin ? "APPROVED" : "NOT_SUBMITTED";
      u.kyc = u.kyc ?? null;
    }
    return u as User;
  });
  return db;
}
export function publicMethod(m: PaymentMethod) { return m; }
export function publicFormat(f: MessageFormat) {
  // Formats are public to the Android app (GET /api/v1/formats) — they contain no user data.
  return f;
}
