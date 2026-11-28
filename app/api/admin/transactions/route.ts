import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb } from "@/lib/store";
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !u.isAdmin) return NextResponse.json({ error: "Admin only." }, { status: 403 });
  const db = await loadDb();
  const url = new URL(req.url);
  const limit = Math.min(200, parseInt(url.searchParams.get("limit") || "100", 10) || 100);
  const items = [...db.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)
    .map((t) => ({ ...t, userEmail: db.users.find((x) => x.id === t.userId)?.email || "?" }));
  return NextResponse.json({ items, total: db.transactions.length });
}
