import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb } from "@/lib/store";
// GET/PUT /api/auth/allowlist — per-user IP allowlist + allowed origins.
// When set, /api/v1/* rejects other IPs (when the IP is known) and other
// Origins (when an Origin header is sent). Empty = no restriction.
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  return NextResponse.json({ allowedOrigins: u.allowedOrigins || [], allowedIps: u.allowedIps || [] });
}
export async function PUT(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const db = await loadDb();
  const user = db.users.find((x) => x.id === u.id);
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const clean = (v: any) => (Array.isArray(v) ? v.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 20) : []);
  user.allowedOrigins = clean(b.allowedOrigins);
  user.allowedIps = clean(b.allowedIps);
  await saveDb(db);
  return NextResponse.json({ ok: true, allowedOrigins: user.allowedOrigins, allowedIps: user.allowedIps });
}
