import { NextResponse } from "next/server";
import { loadDb, saveDb, uid, nowIso } from "@/lib/store";
import { rateLimit, rateKey, tooMany } from "@/lib/rate";
import { findUserByApiKey } from "@/lib/store";
import { resolveApiKey, scopeForbiddenResponse, recordBadAuth, isKeyBlocked, checkReplay, allowlistError, decryptKeyMaterial } from "@/lib/keys";
import { kycApproved, kycForbiddenResponse } from "@/lib/kyc";
import { validateLinkInput, derivedStatus } from "@/lib/links";
export async function GET(req: Request) {
  const key = req.headers.get("x-api-key") || "";
  const rl = rateLimit(`v1:links:${rateKey(req, key)}`, 120);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const db = await loadDb();
  if (isKeyBlocked(key)) return NextResponse.json({ error: "This key is temporarily blocked after repeated failed auth attempts." }, { status: 429 });
  const resolved = resolveApiKey(db.users, key);
  if (!resolved) { recordBadAuth(key); return NextResponse.json({ error: "Invalid API key." }, { status: 401 }); }
  const user = resolved.user;
  const allowErr = allowlistError(req, user);
  if (allowErr) return NextResponse.json({ error: allowErr }, { status: 403 });
  if (!kycApproved(user)) return kycForbiddenResponse();
  const items = db.paymentLinks.filter((l) => l.userId === user.id).map((l) => ({ ...l, status: derivedStatus(l) }));
  return NextResponse.json({ items });
}
export async function POST(req: Request) {
  const rawBody = await req.text().catch(() => "");
  const body = rawBody ? JSON.parse(rawBody) : {};
  const key = req.headers.get("x-api-key") || body.apiKey || "";
  const rl = rateLimit(`v1:links:${rateKey(req, key)}`, 60);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const db = await loadDb();
  if (isKeyBlocked(key)) return NextResponse.json({ error: "This key is temporarily blocked after repeated failed auth attempts." }, { status: 429 });
  const resolved = resolveApiKey(db.users, key);
  if (!resolved) { recordBadAuth(key); return NextResponse.json({ error: "Invalid API key." }, { status: 401 }); }
  const user = resolved.user;
  if (resolved.scope !== "sk") return scopeForbiddenResponse(resolved.scope, "create payment links");
  if (rawBody) { const rep = checkReplay(req, rawBody, decryptKeyMaterial(user.secretKeyEnc)); if (!rep.ok) return NextResponse.json({ error: rep.error }, { status: 401 }); }
  const allowErr = allowlistError(req, user);
  if (allowErr) return NextResponse.json({ error: allowErr }, { status: 403 });
  if (!kycApproved(user)) return kycForbiddenResponse();
  const v = validateLinkInput(body);
  if (v.error) return NextResponse.json({ error: v.error }, { status: 400 });
  const link = { id: uid(), userId: user.id, ...v.data, status: "active", paidTrxId: null, paidTransactionId: null, paidAt: null, createdAt: nowIso() };
  db.paymentLinks.push(link as any);
  await saveDb(db);
  const base = process.env.NEXT_PUBLIC_APP_URL || "";
  return NextResponse.json({ ok: true, link, url: `${base}/pay/${link.id}` }, { status: 201 });
}
