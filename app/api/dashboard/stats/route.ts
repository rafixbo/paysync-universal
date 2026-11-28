import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, publicUser, kycForOwner } from "@/lib/store";
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const mine = db.transactions.filter((t) => t.userId === u.id);
  const today = new Date().toISOString().slice(0, 10);
  const byMethod: Record<string, number> = {};
  mine.forEach((t) => { byMethod[t.methodSlug] = (byMethod[t.methodSlug] || 0) + 1; });
  return NextResponse.json({
    user: { ...publicUser(u), kyc: kycForOwner(u) },
    stats: { total: mine.length, today: mine.filter((t) => t.createdAt.slice(0, 10) === today).length, byMethod },
    methods: db.paymentMethods.filter((m) => m.enabled),
    baseUrl: process.env.NEXT_PUBLIC_APP_URL || "",
  });
}
