import { NextResponse } from "next/server";
import { currentUser, hashPassword } from "@/lib/auth";
import { loadDb, saveDb } from "@/lib/store";
// POST /api/admin/users/[id]/reset-password { newPassword } — admin only.
// Lets the admin fix a locked-out account without touching the database.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const admin = await currentUser();
  if (!admin) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  if (!admin.isAdmin) return NextResponse.json({ error: "Admin only." }, { status: 403 });
  const { newPassword } = await req.json().catch(() => ({}));
  if (!newPassword || String(newPassword).length < 8)
    return NextResponse.json({ error: "A new password of at least 8 characters is required." }, { status: 400 });
  const db = await loadDb();
  const u = db.users.find((x) => x.id === params.id);
  if (!u) return NextResponse.json({ error: "User not found." }, { status: 404 });
  u.passwordHash = hashPassword(String(newPassword));
  await saveDb(db);
  return NextResponse.json({ ok: true, user: { id: u.id, email: u.email } });
}
