import { NextResponse } from "next/server";
import { loadDb, saveDb, uid, nowIso } from "@/lib/store";
import { hashPassword, signSession, setSessionCookie } from "@/lib/auth";
export async function POST(req: Request) {
  const { name, email, phone, password } = await req.json().catch(() => ({}));
  if (!name || !email || !phone || !password || String(password).length < 8)
    return NextResponse.json({ error: "Name, email, phone and a password of at least 8 characters are required." }, { status: 400 });
  const db = await loadDb();
  const em = String(email).toLowerCase().trim();
  // PERSONAL USE ONLY (Rafi, 2026-11-28): this instance has ONE account —
  // the owner's. Once it exists, signups are closed for everyone else.
  if (db.users.length > 0)
    return NextResponse.json({ error: "This is a personal instance — signups are closed. Please log in with the owner's account." }, { status: 403 });
  if (db.users.some((u) => u.email.toLowerCase() === em))
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  // First registered user becomes admin (auto-APPROVED, KYC-exempt).
  const isFirst = db.users.length === 0;
  const isAdmin = isFirst || (process.env.ADMIN_EMAIL ? em === process.env.ADMIN_EMAIL.toLowerCase().trim() : false);
  const user = {
    id: uid(), email: em, passwordHash: hashPassword(String(password)),
    name: String(name).trim(), phone: String(phone).trim(),
    apiKeyHash: null, apiKeyPrefix: null,
    isAdmin, isDisabled: false, createdAt: nowIso(),
    kycStatus: (isAdmin ? "APPROVED" : "NOT_SUBMITTED") as any, kyc: null,
  };
  db.users.push(user as any);
  await saveDb(db);
  setSessionCookie(signSession(user as any));
  return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, name: user.name, isAdmin, kycStatus: user.kycStatus } });
}
