import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, nowIso } from "@/lib/store";
// POST /api/kyc/submit — logged-in user submits (or resubmits after rejection) KYC.
// Body: fullName, phone, nidNumber, dateOfBirth, address, declaration (true).
// NID is stored as text and NEVER logged.
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  if (u.isAdmin) return NextResponse.json({ error: "Admin accounts are auto-approved and do not need KYC." }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const { fullName, phone, nidNumber, dateOfBirth, address, declaration } = b;
  if (!fullName || !phone || !nidNumber || !dateOfBirth || !address)
    return NextResponse.json({ error: "Full name, phone, NID number, date of birth and address are all required." }, { status: 400 });
  if (declaration !== true)
    return NextResponse.json({ error: "You must tick the declaration that the information is true." }, { status: 400 });
  if (String(nidNumber).trim().length < 10)
    return NextResponse.json({ error: "NID number looks too short — check it and try again." }, { status: 400 });
  const db = await loadDb();
  const user = db.users.find((x) => x.id === u.id);
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  user.kyc = {
    fullName: String(fullName).trim(), phone: String(phone).trim(),
    nidNumber: String(nidNumber).trim(), dateOfBirth: String(dateOfBirth),
    address: String(address).trim(), submittedAt: nowIso(), reviewedAt: null, reviewNote: null,
  };
  user.kycStatus = "PENDING";
  user.phone = String(phone).trim();
  await saveDb(db);
  return NextResponse.json({ ok: true, kycStatus: "PENDING" });
}
