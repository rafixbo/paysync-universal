import { NextResponse } from "next/server";
import { loadDb, findUserByApiKey } from "@/lib/store";
import { rateLimit, rateKey, tooMany } from "@/lib/rate";
import { kycApproved, kycForbiddenResponse } from "@/lib/kyc";
import { resolveApiKey, recordBadAuth, isKeyBlocked, allowlistError } from "@/lib/keys";
import { derivedStatus } from "@/lib/links";
export async function GET(req: Request, { params }: { params: { id: string } }) {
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
  const l = db.paymentLinks.find((x) => x.id === params.id && x.userId === user.id);
  if (!l) return NextResponse.json({ error: "Link not found." }, { status: 404 });
  return NextResponse.json({ link: { ...l, status: derivedStatus(l) } });
}
