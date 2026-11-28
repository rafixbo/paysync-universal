import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb } from "@/lib/store";
import { parseSms } from "@/lib/parse";
// Parser tester: just a format test, so it stays usable even before KYC approval.
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const { sms, methodSlug } = await req.json().catch(() => ({}));
  if (!sms) return NextResponse.json({ error: "sms is required." }, { status: 400 });
  const db = await loadDb();
  const r = parseSms(String(sms), null, db.messageFormats as any, methodSlug || null);
  return NextResponse.json({ parsed: r.parsed, error: r.error, tried: r.tried });
}
