import { NextResponse } from "next/server";
import { loadDb } from "@/lib/store";
// GET /api/v1/formats — enabled formats for the Android app to fetch dynamically.
// No key required. Returns NO user data — only methods + formats.
export async function GET() {
  const db = await loadDb();
  return NextResponse.json({
    methods: db.paymentMethods.filter((m) => m.enabled).map((m) => ({ slug: m.slug, name: m.name, colour: m.colour, senderHints: m.senderHints })),
    formats: db.messageFormats.filter((f) => f.enabled).map((f) => ({ id: f.id, methodSlug: f.methodSlug, name: f.name, senderContains: f.senderContains, bodyContains: f.bodyContains, regex: f.regex, priority: f.priority })),
  });
}
