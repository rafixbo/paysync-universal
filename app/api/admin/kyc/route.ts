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
import { kycForAdmin } from "@/lib/store";
// GET /api/admin/kyc — KYC queue, pending first. Full KYC detail (incl. NID)
// is admin-only; never log NID.
export async function GET(req: Request) {
  const a = await admin(); if (a.err) return a.err;
  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "";
  const order: Record<string, number> = { PENDING: 0, NOT_SUBMITTED: 1, REJECTED: 2, APPROVED: 3 };
  let users = [...a.db!.users].sort((x, y) => (order[x.kycStatus] ?? 9) - (order[y.kycStatus] ?? 9) || x.createdAt.localeCompare(y.createdAt));
  if (status) users = users.filter((u) => u.kycStatus === status);
  const items = users.map((u) => ({
    id: u.id, email: u.email, name: u.name, phone: u.phone,
    isAdmin: u.isAdmin, isDisabled: u.isDisabled, createdAt: u.createdAt,
    kycStatus: u.kycStatus, kyc: kycForAdmin(u),
    txCount: a.db!.transactions.filter((t) => t.userId === u.id).length,
  }));
  const counts = { PENDING: 0, NOT_SUBMITTED: 0, APPROVED: 0, REJECTED: 0 } as Record<string, number>;
  a.db!.users.forEach((u) => { counts[u.kycStatus] = (counts[u.kycStatus] || 0) + 1; });
  return NextResponse.json({ items, counts });
}
