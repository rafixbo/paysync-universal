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
// Bidirectional delta-sync (like the original): client sends its TrxIDs and
// any new transactions; server returns what each side is missing.
export async function POST(req: Request) {
  const rawBody = await req.text().catch(() => "");
  const body = rawBody ? JSON.parse(rawBody) : {};
  const a = await authed(req, body, 60, { secretOnly: true, rawBody });
  if (a.err) return a.err;
  const clientTrxIds: string[] = Array.isArray(body.clientTrxIds) ? body.clientTrxIds.map(String) : [];
  const incoming: any[] = Array.isArray(body.transactions) ? body.transactions : [];
  const serverIds = new Set(a.db!.transactions.filter((t) => t.userId === a.user!.id).map((t) => t.trxId));
  const missingOnServer = clientTrxIds.filter((id) => !serverIds.has(id));
  const missingOnClient = a.db!.transactions.filter((t) => t.userId === a.user!.id && !clientTrxIds.includes(t.trxId));
  const inserted: any[] = []; const rejected: any[] = [];
  for (const item of incoming) {
    const rawSms = item.rawSms ? String(item.rawSms) : null;
    let methodSlug = item.methodSlug, trxId = item.trxId, senderNumber = item.senderNumber, amountTk = item.amountTk;
    if (rawSms) {
      const r = parseSms(rawSms, item.sender || null, a.db!.messageFormats as any, methodSlug || null);
      if (!r.parsed) { rejected.push({ trxId: trxId || null, reason: r.error }); continue; }
      methodSlug = r.parsed.methodSlug; trxId = r.parsed.trxId; senderNumber = r.parsed.senderNumber; amountTk = r.parsed.amountTk;
    }
    if (!methodSlug || !trxId || !senderNumber || !amountTk) { rejected.push({ trxId: trxId || null, reason: "Missing fields." }); continue; }
    if (serverIds.has(String(trxId))) continue;
    const paisa = amountToPaisa(String(amountTk));
    if (!Number.isFinite(paisa) || paisa <= 0) { rejected.push({ trxId, reason: "Invalid amount." }); continue; }
    const tx = { id: uid(), userId: a.user!.id, methodSlug: String(methodSlug), trxId: String(trxId), senderNumber: String(senderNumber), amountTk: (paisa / 100).toFixed(2), amountPaisa: paisa, balance: null, rawSms, receivedAt: item.receivedAt || nowIso(), createdAt: nowIso(), source: "android-sync" };
    a.db!.transactions.push(tx as any); inserted.push(tx); serverIds.add(String(trxId));
  }
  if (inserted.length) await saveDb(a.db!);
  return NextResponse.json({ missingOnServer, missingOnClient: missingOnClient.map((t) => ({ trxId: t.trxId, methodSlug: t.methodSlug, senderNumber: t.senderNumber, amountTk: t.amountTk, receivedAt: t.receivedAt })), inserted: inserted.length, rejected });
}
