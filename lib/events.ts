// In-memory event log for the SSE endpoint (GET /api/v1/events).
// Events are appended on ingest / verify / KYC decisions and read by the SSE
// handler, which polls this log every 2s. Capped at 500 entries (serverless
// instances do not share memory — webhooks remain the reliable instant channel
// for servers; SSE is a convenience for apps, with auto-reconnect + lastEventId).
export type AppEvent = { id: number; userId: string; event: string; data: any; createdAt: string };
let seq = 0;
const log: AppEvent[] = [];
export function emitEvent(userId: string, event: string, data: any): AppEvent {
  const e: AppEvent = { id: ++seq, userId, event, data, createdAt: new Date().toISOString() };
  log.push(e);
  if (log.length > 500) log.splice(0, log.length - 500);
  return e;
}
export function eventsSince(userId: string, lastEventId: number): AppEvent[] {
  return log.filter((e) => e.userId === userId && e.id > lastEventId);
}
