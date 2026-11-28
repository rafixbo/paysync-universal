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
import { saveDb } from "@/lib/store";
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const a = await admin(); if (a.err) return a.err;
  const f = a.db!.messageFormats.find((x) => x.id === params.id);
  if (!f) return NextResponse.json({ error: "Format not found." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  if (b.regex !== undefined) { try { new RegExp(String(b.regex)); } catch { return NextResponse.json({ error: "Invalid regex." }, { status: 400 }); } f.regex = String(b.regex); }
  if (b.name !== undefined) f.name = String(b.name);
  if (b.methodSlug !== undefined) f.methodSlug = String(b.methodSlug);
  if (b.senderContains !== undefined) f.senderContains = String(b.senderContains);
  if (b.bodyContains !== undefined) f.bodyContains = String(b.bodyContains);
  if (b.exampleSms !== undefined) f.exampleSms = String(b.exampleSms);
  if (b.priority !== undefined) f.priority = Number(b.priority) || 100;
  if (b.enabled !== undefined) f.enabled = !!b.enabled;
  await saveDb(a.db!); return NextResponse.json({ ok: true, item: f });
}
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const a = await admin(); if (a.err) return a.err;
  const i = a.db!.messageFormats.findIndex((x) => x.id === params.id);
  if (i < 0) return NextResponse.json({ error: "Format not found." }, { status: 404 });
  const [removed] = a.db!.messageFormats.splice(i, 1);
  await saveDb(a.db!); return NextResponse.json({ ok: true, removed });
}
