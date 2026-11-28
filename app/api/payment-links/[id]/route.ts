import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb } from "@/lib/store";
import { derivedStatus } from "@/lib/links";
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const l = db.paymentLinks.find((x) => x.id === params.id && x.userId === u.id);
  if (!l) return NextResponse.json({ error: "Link not found." }, { status: 404 });
  return NextResponse.json({ link: { ...l, status: derivedStatus(l) } });
}
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const l = db.paymentLinks.find((x) => x.id === params.id && x.userId === u.id);
  if (!l) return NextResponse.json({ error: "Link not found." }, { status: 404 });
  l.status = "cancelled"; await saveDb(db);
  return NextResponse.json({ ok: true });
}
