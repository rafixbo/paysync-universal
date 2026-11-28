import { NextResponse } from "next/server";
import { loadDb } from "@/lib/store";
import { retryDelivery } from "@/lib/webhooks";
// POST /api/cron/webhook-retries — cron-friendly retry of failed deliveries
// whose nextRetryAt has passed. Protected by CRON_SECRET (Bearer or ?secret=).
// Wire in Vercel Cron (vercel.json) or call manually.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  const url = new URL(req.url);
  const given = auth.replace(/^Bearer\s+/i, "") || url.searchParams.get("secret") || "";
  if (!secret || given !== secret) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const db = await loadDb();
  const due = db.webhookDeliveries.filter((d) => d.status === "failed" && d.nextRetryAt && new Date(d.nextRetryAt).getTime() <= Date.now());
  let retried = 0;
  for (const d of due) { const r = await retryDelivery(d.id); if (r.ok) retried++; }
  return NextResponse.json({ ok: true, due: due.length, retried });
}
// Vercel Cron invokes GET — same handler, same CRON_SECRET check.
export async function GET(req: Request) { return POST(req); }
