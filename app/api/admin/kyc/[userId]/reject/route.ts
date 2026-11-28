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
import { saveDb, nowIso } from "@/lib/store";
import { dispatchWebhook } from "@/lib/webhooks";
export async function POST(req: Request, { params }: { params: { userId: string } }) {
  const a = await admin(); if (a.err) return a.err;
  const b = await req.json().catch(() => ({}));
  if (!b.reason || !String(b.reason).trim())
    return NextResponse.json({ error: "A rejection reason is required — the user will see it." }, { status: 400 });
  const u = a.db!.users.find((x) => x.id === params.userId);
  if (!u) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (!u.kyc) return NextResponse.json({ error: "This user has not submitted KYC yet." }, { status: 400 });
  u.kycStatus = "REJECTED";
  u.kyc.reviewedAt = nowIso();
  u.kyc.reviewNote = String(b.reason).trim();
  await saveDb(a.db!);
  await dispatchWebhook(a.db!, u.id, "kyc.rejected", { userId: u.id, email: u.email, reason: String(b.reason).trim() });
  return NextResponse.json({ ok: true, kycStatus: "REJECTED" });
}
