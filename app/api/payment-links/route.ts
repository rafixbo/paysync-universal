import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, uid, nowIso } from "@/lib/store";
import { validateLinkInput, derivedStatus } from "@/lib/links";
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const items = db.paymentLinks.filter((l) => l.userId === u.id).map((l) => ({ ...l, status: derivedStatus(l) }));
  return NextResponse.json({ items, kycStatus: u.kycStatus });
}
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  if (u.kycStatus !== "APPROVED" && !u.isAdmin)
    return NextResponse.json({ error: "KYC_NOT_APPROVED", message: "Approve KYC before creating a payment link." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const v = validateLinkInput(b);
  if (v.error) return NextResponse.json({ error: v.error }, { status: 400 });
  const db = await loadDb();
  const link = { id: uid(), userId: u.id, ...v.data, status: "active", paidTrxId: null, paidTransactionId: null, paidAt: null, createdAt: nowIso() };
  db.paymentLinks.push(link as any);
  await saveDb(db);
  const base = process.env.NEXT_PUBLIC_APP_URL || "";
  return NextResponse.json({ ok: true, link, url: `${base}/pay/${link.id}` }, { status: 201 });
}
