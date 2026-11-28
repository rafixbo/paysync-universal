import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb } from "@/lib/store";
async function admin() {
  const u = await currentUser();
  if (!u) return { err: NextResponse.json({ error: "Not logged in." }, { status: 401 }) };
  if (!u.isAdmin) return { err: NextResponse.json({ error: "Admin only." }, { status: 403 }) };
  const db = await loadDb();
  return { db, user: u };
}
import { saveDb, uid, nowIso } from "@/lib/store";
export async function GET() { const a = await admin(); if (a.err) return a.err; return NextResponse.json({ items: a.db!.paymentMethods }); }
export async function POST(req: Request) {
  const a = await admin(); if (a.err) return a.err;
  const b = await req.json().catch(() => ({}));
  if (!b.slug || !b.name) return NextResponse.json({ error: "slug and name are required." }, { status: 400 });
  const slug = String(b.slug).toLowerCase().trim().replace(/[^a-z0-9-]/g, "");
  if (a.db!.paymentMethods.some((m) => m.slug === slug)) return NextResponse.json({ error: "A method with this slug already exists." }, { status: 409 });
  const m = { id: uid(), slug, name: String(b.name), colour: b.colour || "#0F766E", senderHints: Array.isArray(b.senderHints) ? b.senderHints : [], enabled: b.enabled !== false, createdAt: nowIso() };
  a.db!.paymentMethods.push(m as any); await saveDb(a.db!);
  return NextResponse.json({ ok: true, item: m }, { status: 201 });
}
