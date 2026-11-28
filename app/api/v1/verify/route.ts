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
import { saveDb } from "@/lib/store";
// POST /api/v1/verify { phone, apiKey } — header x-api-key or body.
// Confirms the key belongs to the phone; used by the Android app on setup.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const a = await authed(req, body, 120);
  if (a.err) return a.err;
  const phone = String(body.phone || "").trim();
  if (!phone) return NextResponse.json({ error: "phone is required." }, { status: 400 });
  if (a.user!.phone !== phone)
    return NextResponse.json({ ok: false, error: "Phone does not match this API key's account." }, { status: 403 });
  return NextResponse.json({ ok: true, user: { email: a.user!.email, phone: a.user!.phone, kycStatus: a.user!.kycStatus } });
}
