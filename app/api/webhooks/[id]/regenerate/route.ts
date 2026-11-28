import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, sha256 } from "@/lib/store";
import { generateWebhookSecret, encryptSecret } from "@/lib/webhooks";
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const hook = db.webhooks.find((x) => x.id === params.id && x.userId === u.id);
  if (!hook) return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
  const secret = generateWebhookSecret();
  hook.secretHash = sha256(secret); (hook as any).secretEnc = encryptSecret(secret);
  await saveDb(db);
  return NextResponse.json({ ok: true, secret });
}
