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
import { publicUser } from "@/lib/store";
export async function GET() {
  const a = await admin(); if (a.err) return a.err;
  const items = a.db!.users.map((u) => ({
    ...publicUser(u),
    txCount: a.db!.transactions.filter((t) => t.userId === u.id).length,
  }));
  return NextResponse.json({ items });
}
