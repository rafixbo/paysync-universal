export default function Security() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <p className="eyebrow">Developers</p>
      <h1 className="text-3xl font-bold tracking-tight mt-1">PaySync security</h1>
      <p className="text-slate-600 mt-2">What is implemented in code, what is documented guidance, and what this system honestly does <b>not</b> stop.</p>
      <h2 className="text-xl font-bold mt-8">Implemented in code</h2>
      <ul className="list-disc ml-5 mt-2 space-y-2 text-slate-700 text-sm">
        <li><b>Scoped keys:</b> <code>pk_live_…</code> is read-only (verify-payment, link status, formats, SSE) and can never ingest or create links — the server returns <code>403 SCOPE_FORBIDDEN</code>. <code>sk_live_…</code> is full-scope, server-side only. Both stored as SHA-256 hashes; full value shown once.</li>
        <li><b>Server-side re-parse:</b> when <code>rawSms</code> is sent, the server re-parses it with the admin-configured formats and rejects client-parsed amount/TrxID that disagree. Client values are never trusted alone.</li>
        <li><b>Replay protection:</b> secret-key POSTs accept <code>X-PaySync-Timestamp + X-PaySync-Nonce + X-PaySync-Signature</code> (HMAC-SHA256 of <code>timestamp.nonce.rawBody</code> with the secret key). Timestamps older than 5 minutes and reused nonces are rejected.</li>
        <li><b>Rate limits:</b> 60/min ingest, 120/min verify, publishable keys capped at 30/min. 429 + <code>Retry-After</code>.</li>
        <li><b>Bad-auth lock:</b> 20 failed auth attempts in 10 minutes temporarily blocks that key for 10 minutes.</li>
        <li><b>IP / origin allowlist:</b> per-user <code>allowedIps[] / allowedOrigins[]</code> (dashboard Settings) — enforced on /api/v1/* when set.</li>
        <li><b>KYC gate:</b> no API use, link creation, or webhook activation until KYC is APPROVED (403 KYC_NOT_APPROVED).</li>
        <li><b>Webhook signatures:</b> HMAC-SHA256 of <code>timestamp.rawBody</code> with the webhook secret; secret stored AES-256-GCM encrypted, never logged.</li>
        <li><b>Passwords:</b> scrypt hashing. Sessions: httpOnly cookies, JWT. Security headers (nosniff, frame deny, CSP) on all responses.</li>
      </ul>
      <h2 className="text-xl font-bold mt-8">Documented guidance (not enforced by the server)</h2>
      <ul className="list-disc ml-5 mt-2 space-y-2 text-slate-700 text-sm">
        <li><b>MITM / certificate pinning:</b> always use https. Pinning is opt-in in the SDKs — OkHttp <code>CertificatePinner</code> snippet (Kotlin) and Dart <code>SecurityContext</code> guidance on <a className="underline" href="/sdk">/sdk</a>. Get the pin from your domain's certificate.</li>
        <li><b>App tamper:</b> do not ship the secret key in any app. Use Play Integrity / root checks and R8/ProGuard obfuscation in the host app. These raise the bar — they do not make an app unhackable.</li>
      </ul>
      <h2 className="text-xl font-bold mt-8">What this does NOT stop</h2>
      <ul className="list-disc ml-5 mt-2 space-y-2 text-slate-700 text-sm">
        <li>A stolen <b>publishable</b> key can read your verify results — that is by design (read-only), but rotate it if it leaks.</li>
        <li>A stolen <b>secret</b> key can ingest fake transactions until you revoke it — rotate/revoke immediately from the dashboard, and use replay signatures + IP allowlist to limit the damage.</li>
        <li>A rooted/modified phone can fake SMS in the companion app — the server re-parse only checks format, it cannot prove the SMS really arrived from bKash. Treat PaySync verification as strong evidence, not bank-grade proof. For high-value sales, confirm the money in your bKash/Nagad app too.</li>
        <li>SSE on Vercel serverless is best-effort (connections get capped) — webhooks are the reliable instant channel for servers.</li>
      </ul>
      <h2 className="text-xl font-bold mt-8">Verify a replay signature (Node.js)</h2>
      <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-4 overflow-x-auto mt-2">{`const crypto = require("crypto");
const sig = crypto.createHmac("sha256", process.env.PAYSYNC_SECRET_KEY)
  .update(timestamp + "." + nonce + "." + rawBody).digest("hex");
// Send: X-PaySync-Timestamp, X-PaySync-Nonce, X-PaySync-Signature`}</pre>
    </div>
  );
}
