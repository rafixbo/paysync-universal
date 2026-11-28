import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb } from "@/lib/store";
import { dispatchWebhook } from "@/lib/webhooks";
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const hook = db.webhooks.find((x) => x.id === params.id && x.userId === u.id);
  if (!hook) return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
  await dispatchWebhook(db, u.id, "payment.received", { test: true, transaction: { trxId: "TEST123", senderNumber: u.phone, amountTk: "1.00", methodSlug: "bkash" } }, { webhookId: hook.id });
  return NextResponse.json({ ok: true, message: "Test payment.received event dispatched. Check the delivery log below." });
}
