import { NextResponse } from "next/server";
import { loadDb, findUserByApiKey } from "@/lib/store";
import { rateLimit, rateKey, tooMany } from "@/lib/rate";
import { kycApproved, kycForbiddenResponse } from "@/lib/kyc";
import { emitEvent } from "@/lib/events";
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
// GET /api/v1/verify-payment?senderNumber=&trxId=&amount=&method=
// The core verification endpoint: MATCH or NOT FOUND.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const a = await authed(req, { apiKey: url.searchParams.get("apiKey") }, 120);
  if (a.err) return a.err;
  const senderNumber = url.searchParams.get("senderNumber") || "";
  const trxId = url.searchParams.get("trxId") || "";
  const amount = url.searchParams.get("amount") || "";
  const method = url.searchParams.get("method") || "";
  if (!senderNumber || !trxId || !amount)
    return NextResponse.json({ error: "senderNumber, trxId and amount are required." }, { status: 400 });
  const paisa = Math.round(parseFloat(String(amount).replace(/,/g, "")) * 100);
  const tx = a.db!.transactions.find((t) =>
    t.userId === a.user!.id && t.trxId === trxId && t.senderNumber === senderNumber &&
    t.amountPaisa === paisa && (!method || t.methodSlug === method));
  if (!tx) return NextResponse.json({ matched: false, transaction: null });
  emitEvent(a.user!.id, "payment.verified", { trxId: tx.trxId, senderNumber: tx.senderNumber, amountTk: tx.amountTk, methodSlug: tx.methodSlug });
  return NextResponse.json({ matched: true, transaction: { id: tx.id, methodSlug: tx.methodSlug, trxId: tx.trxId, senderNumber: tx.senderNumber, amountTk: tx.amountTk, receivedAt: tx.receivedAt } });
}
