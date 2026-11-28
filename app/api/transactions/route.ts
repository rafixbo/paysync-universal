import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { loadDb, saveDb, uid, nowIso } from "@/lib/store";
import { parseSms, amountToPaisa } from "@/lib/parse";
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = await loadDb();
  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10) || 20));
  const method = url.searchParams.get("method") || "";
  const q = (url.searchParams.get("q") || "").toLowerCase();
  let list = db.transactions.filter((t) => t.userId === u.id);
  if (method) list = list.filter((t) => t.methodSlug === method);
  if (q) list = list.filter((t) => t.trxId.toLowerCase().includes(q) || t.senderNumber.includes(q));
  list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = list.length;
  const items = list.slice((page - 1) * limit, page * limit);
  return NextResponse.json({ items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
}
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const db = await loadDb();
  let { methodSlug, trxId, senderNumber, amountTk, rawSms } = b;
  // If rawSms is given, server-side parse is authoritative.
  if (rawSms) {
    const r = parseSms(String(rawSms), null, db.messageFormats as any, methodSlug || null);
    if (!r.parsed) return NextResponse.json({ error: r.error }, { status: 400 });
    methodSlug = r.parsed.methodSlug; trxId = r.parsed.trxId;
    senderNumber = r.parsed.senderNumber; amountTk = r.parsed.amountTk;
  }
  if (!methodSlug || !trxId || !senderNumber || !amountTk)
    return NextResponse.json({ error: "methodSlug, trxId, senderNumber and amountTk are required (or provide rawSms)." }, { status: 400 });
  const paisa = amountToPaisa(String(amountTk));
  if (!Number.isFinite(paisa) || paisa <= 0) return NextResponse.json({ error: "Invalid amount." }, { status: 400 });
  if (db.transactions.some((t) => t.userId === u.id && t.methodSlug === methodSlug && t.trxId === String(trxId)))
    return NextResponse.json({ error: "A transaction with this TrxID already exists for this method." }, { status: 409 });
  const tx = { id: uid(), userId: u.id, methodSlug: String(methodSlug), trxId: String(trxId), senderNumber: String(senderNumber), amountTk: (paisa / 100).toFixed(2), amountPaisa: paisa, balance: null, rawSms: rawSms ? String(rawSms) : null, receivedAt: nowIso(), createdAt: nowIso(), source: "manual" };
  db.transactions.push(tx as any);
  await saveDb(db);
  return NextResponse.json({ ok: true, transaction: tx }, { status: 201 });
}
