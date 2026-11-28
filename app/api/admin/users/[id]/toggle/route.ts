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
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const a = await admin(); if (a.err) return a.err;
  const u = a.db!.users.find((x) => x.id === params.id);
  if (!u) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (u.id === a.user!.id) return NextResponse.json({ error: "You cannot disable your own account." }, { status: 400 });
  u.isDisabled = !u.isDisabled; await saveDb(a.db!);
  return NextResponse.json({ ok: true, isDisabled: u.isDisabled });
}
