export default function Sdk() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <p className="eyebrow">Developers</p>
      <h1 className="text-3xl font-bold tracking-tight mt-1">PaySync SDKs — Dart (Flutter) + Kotlin (Android)</h1>
      <h2 className="text-xl font-bold mt-8">Two key types — read this first</h2>
      <table className="w-full text-sm mt-3 bg-white border rounded-xl overflow-hidden"><thead><tr className="text-left bg-slate-50"><th className="p-3">Key</th><th className="p-3">Where it lives</th><th className="p-3">Can do</th></tr></thead><tbody>
        <tr className="border-t"><td className="p-3 font-bold">pk_live_… (publishable)</td><td className="p-3">In your Flutter/Kotlin app — safe</td><td className="p-3">verify-payment, payment-link status, formats, live events. Read-only. 30/min.</td></tr>
        <tr className="border-t"><td className="p-3 font-bold">sk_live_… (secret)</td><td className="p-3">Your server ONLY</td><td className="p-3">Everything: ingest, sync, create links. Never put this in an app/APK — it will be stolen.</td></tr>
      </tbody></table>
      <p className="text-sm text-slate-600 mt-2">Generate both in Dashboard → API keys. Rotate or revoke each type separately. Full value is shown once.</p>

      <h2 className="text-xl font-bold mt-10">Dart / Flutter</h2>
      <p className="text-sm text-slate-600">Source in the repo: <code>sdk/dart/</code> — <code>lib/paysync.dart</code>, <code>pubspec.yaml</code>, README with flutter_secure_storage example.</p>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-3">{`final client = PaySyncClient(
  publishableKey: pk, // pk_live_... ONLY
  baseUrl: 'https://your-paysync.vercel.app', // https only
);
final res = await client.verifyPayment(
  senderNumber: '01712345678', trxId: '9AB1234567',
  amount: '500.00', method: 'bkash',
);
if (res['matched'] == true) { /* paid */ }
// Live events (auto-reconnect + lastEventId):
client.events().listen((e) {
  if (e['event'] == 'payment.verified') { /* refresh UI */ }
});`}</pre>

      <h2 className="text-xl font-bold mt-10">Kotlin / Android</h2>
      <p className="text-sm text-slate-600">Source in the repo: <code>sdk/kotlin/</code> — <code>com/paysync/PaySyncClient.kt</code>, <code>build.gradle.kts</code>, README with EncryptedSharedPreferences example.</p>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-3">{`val client = PaySyncClient(
    publishableKey = pk, // pk_live_... ONLY
    baseUrl = "https://your-paysync.vercel.app", // https only
)
val res = client.verifyPayment("01712345678", "9AB1234567", "500.00", "bkash")
if (res.optBoolean("matched")) { /* paid */ }
// Live events (Flow, auto-reconnect):
lifecycleScope.launch {
    client.events().collect { e ->
        if (e.optString("event") == "payment.verified") { /* refresh UI */ }
    }
}`}</pre>

      <h2 className="text-xl font-bold mt-10">Instant events</h2>
      <p className="text-sm text-slate-700 mt-2">Both SDKs stream <code>GET /api/v1/events</code> (SSE) with auto-reconnect, exponential backoff, and <code>lastEventId</code> resume. Vercel serverless caps long SSE connections — the SDKs reconnect automatically, and webhooks remain the reliable instant channel for servers. Full security notes: <a className="underline" href="/docs/security">/docs/security</a>.</p>
    </div>
  );
}
