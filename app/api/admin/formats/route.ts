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
import { saveDb, uid } from "@/lib/store";
export async function GET() { const a = await admin(); if (a.err) return a.err; return NextResponse.json({ items: a.db!.messageFormats }); }
export async function POST(req: Request) {
  const a = await admin(); if (a.err) return a.err;
  const b = await req.json().catch(() => ({}));
  if (!b.methodSlug || !b.name || !b.regex) return NextResponse.json({ error: "methodSlug, name and regex are required." }, { status: 400 });
  try { new RegExp(String(b.regex)); } catch { return NextResponse.json({ error: "Invalid regex." }, { status: 400 }); }
  const f = { id: uid(), methodSlug: String(b.methodSlug), name: String(b.name), senderContains: b.senderContains || "", bodyContains: b.bodyContains || "", regex: String(b.regex), exampleSms: b.exampleSms || "", priority: Number(b.priority) || 100, enabled: b.enabled !== false };
  a.db!.messageFormats.push(f as any); await saveDb(a.db!);
  return NextResponse.json({ ok: true, item: f }, { status: 201 });
}
