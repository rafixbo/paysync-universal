import { NextResponse } from "next/server";
import { loadDb } from "@/lib/store";
import { verifyPassword, signSession, setSessionCookie } from "@/lib/auth";
export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  const db = await loadDb();
  const u = db.users.find((x) => x.email.toLowerCase() === String(email).toLowerCase().trim());
  if (!u || !verifyPassword(String(password), u.passwordHash))
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  if (u.isDisabled) return NextResponse.json({ error: "This account is disabled. Contact an admin." }, { status: 403 });
  setSessionCookie(signSession(u));
  return NextResponse.json({ ok: true, user: { id: u.id, email: u.email, name: u.name, isAdmin: u.isAdmin, kycStatus: u.kycStatus } });
}
