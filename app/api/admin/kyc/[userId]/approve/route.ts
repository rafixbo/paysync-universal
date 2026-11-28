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
import { emitEvent } from "@/lib/events";
export async function POST(_req: Request, { params }: { params: { userId: string } }) {
  const a = await admin(); if (a.err) return a.err;
  const u = a.db!.users.find((x) => x.id === params.userId);
  if (!u) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (!u.kyc) return NextResponse.json({ error: "This user has not submitted KYC yet." }, { status: 400 });
  u.kycStatus = "APPROVED";
  u.kyc.reviewedAt = nowIso();
  u.kyc.reviewNote = null;
  await saveDb(a.db!);
  emitEvent(u.id, "kyc.approved", { userId: u.id, email: u.email });
  await dispatchWebhook(a.db!, u.id, "kyc.approved", { userId: u.id, email: u.email });
  return NextResponse.json({ ok: true, kycStatus: "APPROVED" });
}
