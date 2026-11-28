import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { retryDelivery } from "@/lib/webhooks";
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const r = await retryDelivery(params.id);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 404 });
  return NextResponse.json({ ok: true });
}
