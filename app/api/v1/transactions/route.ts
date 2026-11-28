import { NextResponse } from "next/server";
import { loadDb, findUserByApiKey } from "@/lib/store";
import { rateLimit, rateKey, tooMany } from "@/lib/rate";
import { kycApproved, kycForbiddenResponse } from "@/lib/kyc";
import { resolveApiKey, scopeForbiddenResponse, recordBadAuth, isKeyBlocked, checkReplay, allowlistError, decryptKeyMaterial } from "@/lib/keys";
function apiKeyFrom(req: Request, body?: any): string | null {
  return req.headers.get("x-api-key") || body?.apiKey || null;
}
async function authed(req: Request, body: any, limit: number, opts: { secretOnly?: boolean; rawBody?: string } = {}) {
  const key = apiKeyFrom(req, body);
  if (!key) return { err: NextResponse.json({ error: "Missing API key. Send x-api-key header." }, { status: 401 }) };
  if (isKeyBlocked(key)) return { err: NextResponse.json({ error: "This key is temporarily blocked after repeated failed auth attempts. Wait 10 minutes or rotate the key." }, { status: 429 }) };
  const db = await loadDb();
  const resolved = resolveApiKey(db.users, key);
  if (!resolved) { recordBadAuth(key); return { err: NextResponse.json({ error: "Invalid API key." }, { status: 401 }) }; }
  const { user, scope } = resolved;
  if (user.isDisabled) return { err: NextResponse.json({ error: "This account is disabled." }, { status: 403 }) };
  const allowErr = allowlistError(req, user);
  if (allowErr) return { err: NextResponse.json({ error: allowErr }, { status: 403 }) };
  if (opts.secretOnly && scope !== "sk") return { err: scopeForbiddenResponse(scope, "ingest transactions or create payment links") };
  // Replay protection (optional headers; enforced when sent) on secret POSTs.
  if (opts.rawBody !== undefined && scope === "sk") {
    const rawSecret = decryptKeyMaterial(user.secretKeyEnc) || null;
    const rep = checkReplay(req, opts.rawBody, rawSecret);
    if (!rep.ok) return { err: NextResponse.json({ error: rep.error }, { status: 401 }) };
  }
  if (!kycApproved(user)) return { err: kycForbiddenResponse() };
  // Publishable keys are stricter: max 30/min regardless of endpoint.
  const effLimit = scope === "pk" ? Math.min(limit, 30) : limit;
  const rl = rateLimit(`v1:${scope}:${rateKey(req, key)}`, effLimit);
  if (!rl.ok) return { err: tooMany(rl.retryAfter) };
  return { db, user, key, scope };
}
import { saveDb, uid, nowIso } from "@/lib/store";
import { parseSms, amountToPaisa } from "@/lib/parse";
import { dispatchWebhook } from "@/lib/webhooks";
import { emitEvent } from "@/lib/events";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const a = await authed(req, { apiKey: url.searchParams.get("apiKey") }, 120);
  if (a.err) return a.err;
  const phone = url.searchParams.get("phone") || "";
  if (phone && a.user!.phone !== phone)
    return NextResponse.json({ error: "phone does not match this API key's account." }, { status: 403 });
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10) || 50));
  const cursor = url.searchParams.get("cursor") || "";
  let list = a.db!.transactions.filter((t) => t.userId === a.user!.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  if (cursor) { const idx = list.findIndex((t) => t.id === cursor); if (idx >= 0) list = list.slice(idx + 1); }
  const items = list.slice(0, limit);
  const nextCursor = list.length > limit ? items[items.length - 1].id : null;
  return NextResponse.json({ transactions: items.map((t) => ({ id: t.id, methodSlug: t.methodSlug, trxId: t.trxId, senderNumber: t.senderNumber, amountTk: t.amountTk, amountPaisa: t.amountPaisa, balance: t.balance, receivedAt: t.receivedAt, createdAt: t.createdAt })), nextCursor });
}
export async function POST(req: Request) {
  const rawBody = await req.text().catch(() => "");
  const body = rawBody ? JSON.parse(rawBody) : {};
  const a = await authed(req, body, 60, { secretOnly: true, rawBody });
  if (a.err) return a.err;
  const items = Array.isArray(body.transactions) ? body.transactions : [body];
  const inserted: any[] = []; const duplicates: any[] = []; const rejected: any[] = [];
  for (const item of items) {
    const rawSms = item.rawSms ? String(item.rawSms) : null;
    let methodSlug = item.methodSlug, trxId = item.trxId, senderNumber = item.senderNumber, amountTk = item.amountTk;
    // SERVER RE-PARSE: if rawSms is present it is authoritative. Client-parsed
    // values that disagree are REJECTED (fixes the original's trust-the-app flaw).
    if (rawSms) {
      const r = parseSms(rawSms, item.sender || null, a.db!.messageFormats as any, methodSlug || null);
      if (!r.parsed) { rejected.push({ trxId: trxId || null, reason: r.error }); continue; }
      if (trxId && String(trxId) !== r.parsed.trxId) { rejected.push({ trxId, reason: "Client trxId does not match server-parsed TrxID." }); continue; }
      if (amountTk && String(amountTk).replace(/,/g, "") !== r.parsed.amountTk) { rejected.push({ trxId: r.parsed.trxId, reason: "Client amount does not match server-parsed amount." }); continue; }
      methodSlug = r.parsed.methodSlug; trxId = r.parsed.trxId; senderNumber = r.parsed.senderNumber; amountTk = r.parsed.amountTk;
    }
    if (!methodSlug || !trxId || !senderNumber || !amountTk) { rejected.push({ trxId: trxId || null, reason: "methodSlug, trxId, senderNumber and amountTk are required (or rawSms)." }); continue; }
    const paisa = amountToPaisa(String(amountTk));
    if (!Number.isFinite(paisa) || paisa <= 0) { rejected.push({ trxId, reason: "Invalid amount." }); continue; }
    if (a.db!.transactions.some((t) => t.userId === a.user!.id && t.methodSlug === methodSlug && t.trxId === String(trxId))) { duplicates.push({ trxId, methodSlug }); continue; }
    const tx = { id: uid(), userId: a.user!.id, methodSlug: String(methodSlug), trxId: String(trxId), senderNumber: String(senderNumber), amountTk: (paisa / 100).toFixed(2), amountPaisa: paisa, balance: item.balance ? String(item.balance) : (rawSms ? null : null), rawSms, receivedAt: item.receivedAt || nowIso(), createdAt: nowIso(), source: "android" };
    a.db!.transactions.push(tx as any); inserted.push(tx);
  }
  if (inserted.length) await saveDb(a.db!);
  // Webhooks (fire-and-forget, after the response data is ready).
  for (const tx of inserted) { emitEvent(a.user!.id, "payment.received", { trxId: tx.trxId, senderNumber: tx.senderNumber, amountTk: tx.amountTk, methodSlug: tx.methodSlug }); await dispatchWebhook(a.db!, a.user!.id, "payment.received", { transaction: { id: tx.id, trxId: tx.trxId, senderNumber: tx.senderNumber, amountTk: tx.amountTk, methodSlug: tx.methodSlug, receivedAt: tx.receivedAt } }); }
  for (const d of duplicates) await dispatchWebhook(a.db!, a.user!.id, "payment.duplicate", { trxId: d.trxId, methodSlug: d.methodSlug });
  return NextResponse.json({ inserted: inserted.length, duplicates, rejected, transactions: inserted }, { status: 201 });
}
