import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { publicUser, kycForOwner } from "@/lib/store";
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  return NextResponse.json({ user: { ...publicUser(u), kyc: kycForOwner(u) } });
}
