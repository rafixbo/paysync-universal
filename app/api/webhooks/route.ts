import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, uid, nowIso, sha256 } from "@/lib/store";
import { generateWebhookSecret, encryptSecret, WEBHOOK_EVENTS, dispatchWebhook } from "@/lib/webhooks";
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const items = db.webhooks.filter((x) => x.userId === u.id).map((x) => ({ id: x.id, callbackUrl: x.callbackUrl, events: x.events, enabled: x.enabled, createdAt: x.createdAt }));
  const deliveries = db.webhookDeliveries.filter((x) => x.userId === u.id).slice(0, 50).map((d) => ({ id: d.id, event: d.event, url: d.url, statusCode: d.statusCode, status: d.status, attempts: d.attempts, nextRetryAt: d.nextRetryAt, createdAt: d.createdAt }));
  return NextResponse.json({ items, deliveries, kycStatus: u.kycStatus, events: WEBHOOK_EVENTS });
}
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  if (u.kycStatus !== "APPROVED" && !u.isAdmin)
    return NextResponse.json({ error: "KYC_NOT_APPROVED", message: "Approve KYC before activating a webhook." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const url = String(b.callbackUrl || "");
  if (!/^https:\/\/.+/i.test(url)) return NextResponse.json({ error: "callbackUrl must be an https URL." }, { status: 400 });
  const events = Array.isArray(b.events) ? b.events.filter((e: string) => (WEBHOOK_EVENTS as readonly string[]).includes(e)) : [];
  if (!events.length) return NextResponse.json({ error: "Subscribe to at least one event." }, { status: 400 });
  const db = await loadDb();
  const secret = generateWebhookSecret();
  const hook = { id: uid(), userId: u.id, callbackUrl: url, secretHash: sha256(secret), secretEnc: encryptSecret(secret), events, enabled: b.enabled !== false, createdAt: nowIso() };
  db.webhooks.push(hook as any);
  await saveDb(db);
  // Secret shown ONCE — never stored in plaintext, never logged.
  return NextResponse.json({ ok: true, webhook: { id: hook.id, callbackUrl: url, events, enabled: hook.enabled }, secret }, { status: 201 });
}
