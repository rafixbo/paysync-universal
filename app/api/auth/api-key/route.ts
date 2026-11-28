import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, sha256 } from "@/lib/store";
import { generateScopedKey, encryptKeyMaterial } from "@/lib/keys";
// POST /api/auth/api-key { type: "publishable" | "secret" } — generate / rotate.
// Full key is returned ONCE. Publishable = pk_live_… (read-only, app-safe).
// Secret = sk_live_… (server-only; NEVER put in an app/APK).
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const type = b.type === "publishable" ? "publishable" : "secret";
  const db = await loadDb();
  const user = db.users.find((x) => x.id === u.id);
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const { key, prefix } = generateScopedKey(type === "publishable" ? "pk" : "sk");
  if (type === "publishable") {
    user.publishableKeyHash = sha256(key);
    user.publishableKeyPrefix = prefix;
  } else {
    user.secretKeyHash = sha256(key);
    user.secretKeyPrefix = prefix;
    user.secretKeyEnc = encryptKeyMaterial(key);
    user.apiKeyHash = user.secretKeyHash; // legacy field mirrors the secret key
    user.apiKeyPrefix = prefix;
  }
  await saveDb(db);
  const active = user.kycStatus === "APPROVED" || user.isAdmin;
  return NextResponse.json({ ok: true, type, apiKey: key, prefix, kycStatus: user.kycStatus, active });
}
// DELETE /api/auth/api-key?type=publishable|secret — revoke that key type.
export async function DELETE(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const type = new URL(req.url).searchParams.get("type") || "secret";
  const db = await loadDb();
  const user = db.users.find((x) => x.id === u.id);
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (type === "publishable") { user.publishableKeyHash = null; user.publishableKeyPrefix = null; }
  else { user.secretKeyHash = null; user.secretKeyPrefix = null; user.secretKeyEnc = null; user.apiKeyHash = null; user.apiKeyPrefix = null; }
  await saveDb(db);
  return NextResponse.json({ ok: true, revoked: type });
}
