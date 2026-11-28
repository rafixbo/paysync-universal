import { NextResponse } from "next/server";
import { loadDb, saveDb, nowIso } from "@/lib/store";
import { expectedPaisa, derivedStatus, nextDueAt } from "@/lib/links";
import { dispatchWebhook } from "@/lib/webhooks";
// POST /api/pay/[id]/verify { senderNumber, trxId, amountTk?, qty? }
// Matches sender+trxId+amount+method against the merchant's synced transactions.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const b = await req.json().catch(() => ({}));
  const db = await loadDb();
  const link = db.paymentLinks.find((l) => l.id === params.id);
  if (!link) return NextResponse.json({ error: "Payment link not found." }, { status: 404 });
  const status = derivedStatus(link);
  if (status !== "active") return NextResponse.json({ matched: false, error: `This link is ${status}.`, status }, { status: 400 });
  const { senderNumber, trxId, amountTk, qty } = b;
  if (!senderNumber || !trxId) return NextResponse.json({ error: "senderNumber and trxId are required." }, { status: 400 });
  const expected = expectedPaisa(link as any, { amountTk, qty: qty ? Number(qty) : undefined });
  if (expected === null) return NextResponse.json({ error: "Enter an amount to verify." }, { status: 400 });
  if (!Number.isFinite(expected as number)) return NextResponse.json({ error: "Invalid amount (check minimum amount)." }, { status: 400 });
  const tx = db.transactions.find((t) =>
    t.userId === link.userId && t.trxId === String(trxId) && t.senderNumber === String(senderNumber) &&
    t.amountPaisa === expected && t.methodSlug === link.methodSlug);
  const merchant = db.users.find((x) => x.id === link.userId);
  const basePayload = (matched: boolean) => ({ linkId: link.id, linkType: link.type, paymentId: link.id, trxId: String(trxId), amountTk: ((expected as number) / 100).toFixed(2), methodSlug: link.methodSlug, merchant: merchant?.name || null, successUrl: link.successUrl, cancelUrl: link.cancelUrl });
  if (!tx) {
    await dispatchWebhook(db, link.userId, "payment.failed", { ...basePayload(false), reason: "No matching synced transaction yet. Check the TrxID or wait for the phone to sync." }, { callbackUrlOverride: link.callbackUrl || undefined });
    return NextResponse.json({ matched: false, message: "No matching payment found yet — check the TrxID, or wait a moment for the phone to sync, then retry.", status: "failed", payment_id: link.id, trx_id: String(trxId), amount: ((expected as number) / 100).toFixed(2) });
  }
  // Mark paid / advance state per type.
  link.paymentsCount = (link.paymentsCount || 0) + 1;
  link.paidTrxId = tx.trxId; link.paidTransactionId = tx.id; link.paidAt = nowIso();
  if (link.type === "ONE_TIME" || link.type === "INVOICE") link.status = "paid";
  if (link.type === "PRODUCT") { link.soldCount = (link.soldCount || 0) + (qty ? Number(qty) : 1); if (link.stock !== null && link.soldCount >= link.stock) link.status = "out_of_stock"; }
  if (link.type === "SUBSCRIPTION") { link.cycleNumber = (link.cycleNumber || 0) + 1; link.nextDueAt = link.interval ? nextDueAt(link.interval) : null; }
  if (link.maxPayments && link.paymentsCount >= link.maxPayments) link.status = "paid";
  await saveDb(db);
  const payload = { ...basePayload(true), transactionId: tx.id, cycleNumber: link.type === "SUBSCRIPTION" ? link.cycleNumber : undefined, qty: link.type === "PRODUCT" ? (qty ? Number(qty) : 1) : undefined };
  await dispatchWebhook(db, link.userId, "payment.verified", payload, { callbackUrlOverride: link.callbackUrl || undefined });
  await dispatchWebhook(db, link.userId, "payment.received", { ...payload, transaction: { trxId: tx.trxId, senderNumber: tx.senderNumber, amountTk: tx.amountTk, methodSlug: tx.methodSlug } }, { callbackUrlOverride: link.callbackUrl || undefined });
  return NextResponse.json({ matched: true, status: "success", payment_id: link.id, trx_id: tx.trxId, amount: tx.amountTk, linkType: link.type, successUrl: link.successUrl });
}
