import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, sha256 } from "@/lib/store";
import { generateWebhookSecret, encryptSecret, WEBHOOK_EVENTS } from "@/lib/webhooks";
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const hook = db.webhooks.find((x) => x.id === params.id && x.userId === u.id);
  if (!hook) return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  if (b.callbackUrl !== undefined) { if (!/^https:\/\/.+/i.test(String(b.callbackUrl))) return NextResponse.json({ error: "callbackUrl must be an https URL." }, { status: 400 }); hook.callbackUrl = String(b.callbackUrl); }
  if (Array.isArray(b.events)) hook.events = b.events.filter((e: string) => (WEBHOOK_EVENTS as readonly string[]).includes(e));
  if (b.enabled !== undefined) hook.enabled = !!b.enabled;
  await saveDb(db);
  return NextResponse.json({ ok: true, webhook: { id: hook.id, callbackUrl: hook.callbackUrl, events: hook.events, enabled: hook.enabled } });
}
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const i = db.webhooks.findIndex((x) => x.id === params.id && x.userId === u.id);
  if (i < 0) return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
  db.webhooks.splice(i, 1); await saveDb(db);
  return NextResponse.json({ ok: true });
}
