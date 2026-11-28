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
  const m = a.db!.paymentMethods.find((x) => x.id === params.id);
  if (!m) return NextResponse.json({ error: "Method not found." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  if (b.name !== undefined) m.name = String(b.name);
  if (b.colour !== undefined) m.colour = String(b.colour);
  if (b.senderHints !== undefined) m.senderHints = Array.isArray(b.senderHints) ? b.senderHints : [];
  if (b.enabled !== undefined) m.enabled = !!b.enabled;
  await saveDb(a.db!); return NextResponse.json({ ok: true, item: m });
}
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const a = await admin(); if (a.err) return a.err;
  const i = a.db!.paymentMethods.findIndex((x) => x.id === params.id);
  if (i < 0) return NextResponse.json({ error: "Method not found." }, { status: 404 });
  const [removed] = a.db!.paymentMethods.splice(i, 1);
  await saveDb(a.db!); return NextResponse.json({ ok: true, removed });
}
