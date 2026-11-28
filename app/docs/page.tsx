export default function Docs() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <p className="eyebrow">Developers</p>
      <h1 className="text-3xl font-bold tracking-tight mt-1">PaySync API documentation</h1>
      <p className="text-slate-600 mt-2">KYC flow: Sign up → submit KYC (name, phone, NID, date of birth, address) → admin approves → your API keys activate. Until approval, all /api/v1/* calls return <code>403 KYC_NOT_APPROVED</code>, and link/webhook creation is blocked.</p>

      <h2 className="text-xl font-bold mt-10">Integrate in 5 minutes</h2>
      <ol className="list-decimal ml-5 mt-2 space-y-1 text-slate-700">
        <li>Create an account, submit KYC, get approved. Generate a <b>secret key</b> (<code>sk_live_…</code>) for your server and a <b>publishable key</b> (<code>pk_live_…</code>) for your app.</li>
        <li>Create a payment link: <code>POST /api/v1/payment-links</code> with your secret key.</li>
        <li>Redirect the customer to <code>/pay/&lt;id&gt;</code>.</li>
        <li>The customer pays via bKash/Nagad/Rocket to your phone and enters sender + TrxID.</li>
        <li>PaySync verifies against your synced SMS, POSTs a webhook to your callback URL, and redirects to your successUrl.</li>
        <li><b>Never trust redirect params alone</b> — re-verify server-side with <code>GET /api/v1/verify-payment</code> before delivering the order.</li>
      </ol>

      <h2 className="text-xl font-bold mt-10">Payment-link types</h2>
      <table className="w-full text-sm mt-3 bg-white border rounded-xl overflow-hidden"><thead><tr className="text-left bg-slate-50"><th className="p-3">Type</th><th className="p-3">Use case</th><th className="p-3">Amount rule</th></tr></thead><tbody>
        <tr className="border-t"><td className="p-3 font-bold">ONE_TIME</td><td className="p-3">Single fixed payment (course, fee)</td><td className="p-3">Fixed; link closes after one verified payment</td></tr>
        <tr className="border-t"><td className="p-3 font-bold">DONATION</td><td className="p-3">Charity / fundraiser</td><td className="p-3">Donor chooses any amount (optional min + suggested chips)</td></tr>
        <tr className="border-t"><td className="p-3 font-bold">SUBSCRIPTION</td><td className="p-3">Weekly / monthly / yearly billing</td><td className="p-3">Fixed per cycle; each cycle is a separate verified payment with cycle number + nextDueAt</td></tr>
        <tr className="border-t"><td className="p-3 font-bold">INVOICE</td><td className="p-3">Bill a named customer by invoice no.</td><td className="p-3">Total must equal line-item sum; OVERDUE after dueDate if unpaid</td></tr>
        <tr className="border-t"><td className="p-3 font-bold">PRODUCT</td><td className="p-3">Sell one product / digital item</td><td className="p-3">price × qty; closes (OUT_OF_STOCK) when stock hits 0</td></tr>
        <tr className="border-t"><td className="p-3 font-bold">FLEXIBLE</td><td className="p-3">Anything else, any amount</td><td className="p-3">Payer enters any amount; multiple payments allowed</td></tr>
      </tbody></table>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-4">{`# Create a DONATION link (secret key, server-side only)
curl -X POST https://YOUR-DOMAIN/api/v1/payment-links \\
  -H "x-api-key: sk_live_..." -H "Content-Type: application/json" \\
  -d '{"type":"DONATION","title":"Help a student","methodSlug":"bkash",
       "minAmount":"10","suggestedAmounts":[100,500,1000],
       "successUrl":"https://example.com/thanks","callbackUrl":"https://example.com/paysync-webhook"}'

# Create a SUBSCRIPTION link
curl -X POST https://YOUR-DOMAIN/api/v1/payment-links \\
  -H "x-api-key: sk_live_..." -H "Content-Type: application/json" \\
  -d '{"type":"SUBSCRIPTION","title":"Monthly plan","methodSlug":"bkash",
       "amount":"299","interval":"monthly",
       "successUrl":"https://example.com/thanks"}'`}</pre>

      <h2 className="text-xl font-bold mt-10">API reference</h2>
      <div className="space-y-4 mt-3 text-sm">
        <div className="bg-white border rounded-xl p-4"><b>POST /api/v1/verify</b> — verify a key + phone. Body <code>{`{phone, apiKey}`}</code>. Secret or publishable key.</div>
        <div className="bg-white border rounded-xl p-4"><b>POST /api/v1/transactions</b> — ingest (secret key only). Single object or <code>{`{transactions: [...]}`}</code>. Server re-parses <code>rawSms</code> and rejects mismatches; dedupes by method+TrxID. Rate limit 60/min.</div>
        <div className="bg-white border rounded-xl p-4"><b>POST /api/v1/synctransaction</b> — delta sync (secret key only). Body <code>{`{clientTrxIds: [], transactions: []}`}</code>. Returns <code>missingOnServer / missingOnClient</code>.</div>
        <div className="bg-white border rounded-xl p-4"><b>GET /api/v1/transactions?phone=&amp;limit=&amp;cursor=</b> — list your transactions (either key).</div>
        <div className="bg-white border rounded-xl p-4"><b>GET /api/v1/verify-payment?senderNumber=&amp;trxId=&amp;amount=&amp;method=</b> — returns <code>{`{matched, transaction}`}</code>. Either key; publishable keys are limited to 30/min.</div>
        <div className="bg-white border rounded-xl p-4"><b>GET /api/v1/formats</b> — enabled methods + SMS formats for the Android app. No key required; no user data.</div>
        <div className="bg-white border rounded-xl p-4"><b>GET /api/v1/events?lastEventId=</b> — SSE stream of your events (either key). Auto-reconnect with lastEventId; heartbeat every 15s. Vercel caps long SSE — webhooks are the reliable channel for servers.</div>
        <div className="bg-white border rounded-xl p-4"><b>POST /api/v1/payment-links</b> — create a link (secret key only). <b>GET /api/v1/payment-links</b> — list. <b>GET /api/v1/payment-links/[id]</b> — status + paid transaction.</div>
        <div className="bg-white border rounded-xl p-4"><b>POST /api/pay/[id]/verify</b> — public verify for a payment link (senderNumber + TrxID, amount/qty per type). On match: link PAID (or next cycle / stock decremented), webhook fired, redirect params appended.</div>
      </div>

      <h2 className="text-xl font-bold mt-10">Redirect + callback params</h2>
      <p className="text-slate-700 mt-2 text-sm">After a link verify, PaySync redirects to your <code>successUrl</code> (or <code>cancelUrl</code> on cancel) with <code>?status=success|failed&amp;payment_id=&amp;trx_id=&amp;amount=</code> appended. <b>Never trust these params alone</b> — they travel through the customer's browser and can be forged. Always re-verify server-side with <code>GET /api/v1/verify-payment</code> (secret key) and/or check the signed webhook before delivering anything.</p>

      <h2 className="text-xl font-bold mt-10">Webhooks</h2>
      <p className="text-slate-700 mt-2 text-sm">Events: <code>payment.received, payment.verified, payment.duplicate, payment.failed, kyc.approved, kyc.rejected</code>. Delivery: <code>POST</code> JSON to your callback URL with headers <code>X-PaySync-Event, X-PaySync-Signature, X-PaySync-Timestamp, X-PaySync-Event-Id</code>. Signature is HMAC-SHA256 of <code>timestamp + "." + rawBody</code> with your webhook secret. Retries: 1m, 5m, 15m, 1h, 4h (max 5 attempts) via <code>POST /api/cron/webhook-retries</code> (CRON_SECRET) or the Retry button in the dashboard.</p>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-3">{`{
  "event": "payment.verified",
  "eventId": "evt_...",
  "createdAt": "2026-11-28T12:00:00.000Z",
  "userId": "user_...",
  "data": {
    "linkId": "...", "linkType": "ONE_TIME", "paymentId": "...",
    "trxId": "9AB1234567", "amountTk": "500.00",
    "methodSlug": "bkash", "merchant": "Rafi"
  }
}`}</pre>
      <h3 className="font-bold mt-6">Verify the signature — Node.js</h3>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-2">{`const crypto = require("crypto");
function verifyWebhook(secret, timestamp, rawBody, signature) {
  const expected = crypto.createHmac("sha256", secret)
    .update(timestamp + "." + rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
// Reject timestamps older than 5 minutes to stop replays.`}</pre>
      <h3 className="font-bold mt-6">Verify the signature — PHP</h3>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-2">{`$expected = hash_hmac("sha256", $timestamp . "." . $rawBody, $secret);
if (!hash_equals($expected, $signature)) { http_response_code(401); exit; }
// Reject timestamps older than 5 minutes to stop replays.`}</pre>

      <h2 className="text-xl font-bold mt-10">Replay protection (secret-key POSTs)</h2>
      <p className="text-slate-700 mt-2 text-sm">Secret-key POSTs may send <code>X-PaySync-Timestamp</code> (unix seconds), <code>X-PaySync-Nonce</code> (unique per request) and <code>X-PaySync-Signature</code> = HMAC-SHA256(secret key, <code>timestamp + "." + nonce + "." + rawBody</code>). The server rejects timestamps older than 5 minutes and any reused nonce within 5 minutes. The Dart/Kotlin SDKs send these on secret calls automatically (see <a className="underline" href="/sdk">/sdk</a>). Full attack-protection details: <a className="underline" href="/docs/security">/docs/security</a>.</p>

      <h2 className="text-xl font-bold mt-10">Android app setup</h2>
      <ol className="list-decimal ml-5 mt-2 space-y-1 text-slate-700 text-sm">
        <li>Endpoint: <code>https://YOUR-DOMAIN/api/v1</code></li>
        <li>API key: your secret key (<code>sk_live_…</code>) — the companion app syncs with it; never ship it inside a public APK you distribute. For apps you give to others, use the publishable key for verify-only flows.</li>
        <li>Phone: the phone number on your account — verified by <code>POST /api/v1/verify</code>.</li>
        <li>The app fetches formats dynamically from <code>GET /api/v1/formats</code> — new methods work without an app update.</li>
      </ol>
      <p className="text-sm mt-6"><a className="text-[#E2136E] font-semibold underline" href="/docs/security">Security →</a> · <a className="text-[#E2136E] font-semibold underline" href="/sdk">SDKs (Dart + Kotlin) →</a></p>
    </div>
  );
}
