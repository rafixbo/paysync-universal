import { NextResponse } from "next/server";
import { loadDb } from "@/lib/store";
import { resolveApiKey, recordBadAuth } from "@/lib/keys";
import { kycApproved, kycForbiddenResponse } from "@/lib/kyc";
import { eventsSince } from "@/lib/events";
// GET /api/v1/events — SSE stream of this user's events (payment.received,
// payment.verified, kyc.approved, ...). Either key type works.
// Polls the in-memory event log every 2s, emits new events since
// ?lastEventId=, heartbeat every 15s. Vercel serverless caps long SSE
// connections — SDKs auto-reconnect with lastEventId. Webhooks remain the
// reliable instant channel for servers.
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const key = req.headers.get("x-api-key") || new URL(req.url).searchParams.get("apiKey") || "";
  if (!key) return NextResponse.json({ error: "Missing API key." }, { status: 401 });
  const db = await loadDb();
  const resolved = resolveApiKey(db.users, key);
  if (!resolved) { recordBadAuth(key); return NextResponse.json({ error: "Invalid API key." }, { status: 401 }); }
  if (!kycApproved(resolved.user)) return kycForbiddenResponse();
  const userId = resolved.user.id;
  const startId = parseInt(new URL(req.url).searchParams.get("lastEventId") || "0", 10) || 0;
  let lastId = startId;
  let lastBeat = Date.now();
  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      const send = (s: string) => { try { controller.enqueue(enc.encode(s)); } catch { /* closed */ } };
      send(`: connected to PaySync events\n\n`);
      const timer = setInterval(() => {
        const fresh = eventsSince(userId, lastId);
        for (const e of fresh) {
          lastId = e.id;
          send(`id: ${e.id}\nevent: ${e.event}\ndata: ${JSON.stringify({ event: e.event, eventId: e.id, createdAt: e.createdAt, data: e.data })}\n\n`);
        }
        if (Date.now() - lastBeat > 15_000) { lastBeat = Date.now(); send(`: heartbeat\n\n`); }
      }, 2000);
      // @ts-ignore — store timer on the request signal for cleanup
      req.signal?.addEventListener("abort", () => { clearInterval(timer); try { controller.close(); } catch { /* already closed */ } });
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
