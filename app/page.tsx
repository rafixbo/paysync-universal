import Link from "next/link";

const methods = [
  { name: "bKash", colour: "#E2136E", desc: "Incoming bKash SMS parsed and verified automatically." },
  { name: "Nagad", colour: "#F6921E", desc: "Nagad received-money SMS — format editable in Admin." },
  { name: "Rocket", colour: "#8C3494", desc: "Rocket / DBBL received SMS — format editable in Admin." },
];

const features = [
  { t: "Payment links, 6 ways", d: "One-time, donation, subscription, invoice, product and flexible links — share a URL, get paid, no code needed." },
  { t: "Server-side re-parse", d: "Every SMS is re-parsed on the server with admin-configured formats. Client values are never trusted alone — fake TrxIDs are rejected." },
  { t: "Signed webhooks", d: "payment.verified and payment.received POST to your callback URL with an HMAC signature, delivery log and automatic retries." },
  { t: "KYC-gated accounts", d: "Users submit KYC (name, phone, NID, DOB, address). Admins approve before any API key becomes active." },
  { t: "Scoped API keys", d: "pk_live_… is read-only and safe in Flutter/Kotlin apps. sk_live_… is server-only, full scope. Both rotatable and revocable." },
  { t: "Instant, everywhere", d: "Live SSE events for apps, webhooks for servers, and Dart + Kotlin SDKs with auto-reconnect — verification in milliseconds." },
];

const linkTypes = [
  { t: "One-time", d: "Single fixed payment — course, fee, order. Closes after one verified payment." },
  { t: "Donation", d: "Donor chooses any amount, with optional minimum and suggested chips." },
  { t: "Subscription", d: "Weekly / monthly / yearly. Each cycle is a separate verified payment." },
  { t: "Invoice", d: "Bill a named customer by invoice number, with due date and line items." },
  { t: "Product", d: "Sell one item at price × quantity. Closes when stock hits zero." },
  { t: "Flexible", d: "Any amount, any purpose — multiple payments allowed." },
];

const faqs = [
  { q: "Do I need a bKash merchant account?", a: "No. PaySync verifies ordinary person-to-person payments from the SMS your phone receives. No merchant account and no official payment API is required." },
  { q: "How does a customer pay through a link?", a: "They open /pay/<id>, send money to the merchant's number shown on the page, then enter their sender number and TrxID. PaySync matches it against the merchant's synced SMS and marks the link paid." },
  { q: "What is the KYC gate?", a: "Sign up, submit KYC (name, phone, NID number, date of birth, address), and an admin approves you. Until approval, all /api/v1/* calls return 403 KYC_NOT_APPROVED and link/webhook creation is blocked. The first account is the admin and is auto-approved." },
  { q: "Can a fake TrxID get through?", a: "No — the server re-parses the raw SMS with the admin-configured format and rejects client-parsed amounts or TrxIDs that disagree. A TrxID only matches a real synced transaction for that merchant, sender, amount and method." },
  { q: "How do webhooks work?", a: "Add a callback URL in your dashboard. PaySync POSTs signed JSON (HMAC-SHA256) for payment.received, payment.verified, payment.failed and KYC events, with retries at 1m / 5m / 15m / 1h / 4h and a delivery log." },
  { q: "Is there an app SDK?", a: "Yes — Dart (Flutter) and Kotlin (Android) SDKs in /sdk, using the read-only publishable key. The secret key must never go inside an app." },
];

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-14 md:py-20 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="eyebrow">Universal payment verification</p>
            <h1 className="text-4xl md:text-5xl font-bold leading-tight tracking-tight mt-3">Verify any payment by SMS.<br />No merchant account needed.</h1>
            <p className="mt-4 text-lg text-slate-600 max-w-xl">PaySync captures incoming payment SMS on your Android phone, syncs it to the cloud, and lets any website verify a payment by sender + TrxID + amount. Any user can sign up — any payment method can be added.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-primary px-6 py-3 text-base">Create free account</Link>
              <Link href="/docs" className="btn-ghost px-6 py-3 text-base">Read API docs</Link>
            </div>
            <p className="mt-4 text-sm text-slate-500">KYC approval required before your API key activates · First account becomes the admin</p>
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
              {[["6", "payment-link types"], ["3", "methods built in"], ["2", "app SDKs"], ["5 min", "max webhook retry"]].map(([n, l]) => (
                <div key={l}><p className="text-2xl font-bold text-[#1E3A5F]">{n}</p><p className="text-xs text-slate-500 font-medium">{l}</p></div>
              ))}
            </div>
          </div>
          {/* Product mock — a pay-link checkout, CSS only */}
          <div className="relative">
            <div className="card p-0 overflow-hidden max-w-md mx-auto">
              <div className="bg-[#1E3A5F] text-white px-5 py-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-white text-[#1E3A5F] flex items-center justify-center font-bold">R</span>
                <div>
                  <p className="font-bold leading-tight">Rafi&apos;s Course</p>
                  <p className="text-xs text-slate-300">PaySync Secure Checkout</p>
                </div>
                <span className="ml-auto text-[11px] font-bold bg-white/15 px-2 py-1 rounded-full">bKash</span>
              </div>
              <div className="p-5">
                <p className="text-xs font-bold tracking-widest uppercase text-slate-500">Amount to pay</p>
                <p className="text-4xl font-bold mt-1">Tk 500.00</p>
                <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                  <div><p className="text-xs text-slate-500 font-semibold">Send to (bKash)</p><p className="font-bold font-mono">01712-345678</p></div>
                  <span className="text-xs font-bold bg-[#1E3A5F] text-white px-3 py-1.5 rounded-lg">Copy</span>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm"><span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[11px] font-bold">1</span> Send money from your bKash app</div>
                  <div className="flex items-center gap-2 text-sm"><span className="w-5 h-5 rounded-full bg-[#E2136E] text-white flex items-center justify-center text-[11px] font-bold">2</span> Enter sender number + TrxID</div>
                  <div className="flex items-center gap-2 text-sm text-slate-400"><span className="w-5 h-5 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-[11px] font-bold">3</span> Verified — instantly</div>
                </div>
                <div className="mt-4 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-400">TrxID from the payment SMS</div>
                <div className="mt-3 bg-[#E2136E] text-white text-center py-2.5 rounded-xl font-semibold">Verify my payment</div>
                <p className="text-center text-[11px] text-slate-400 mt-3">Secured by PaySync · Server re-parses every SMS</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Methods row */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <p className="text-center text-xs font-bold tracking-widest uppercase text-slate-400">Works with your payment apps</p>
        <div className="flex flex-wrap justify-center gap-3 mt-4">
          {methods.map((m) => (
            <span key={m.name} className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-full px-4 py-2 font-bold text-sm shadow-sm">
              <span className="w-3 h-3 rounded-full" style={{ background: m.colour }} />{m.name}
            </span>
          ))}
          <span className="inline-flex items-center gap-2 bg-[#1E3A5F] text-white rounded-full px-4 py-2 font-bold text-sm">+ any method an admin adds</span>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="max-w-6xl mx-auto px-4 py-10">
        <p className="eyebrow">How it works</p>
        <h2 className="text-3xl font-bold tracking-tight mt-2">Three steps. No gateway paperwork.</h2>
        <div className="grid md:grid-cols-3 gap-4 mt-8">
          {[
            ["1", "Android app captures SMS", "The companion app watches for payment SMS (bKash, Nagad, Rocket…) and parses amount, sender, TrxID and balance. Formats are fetched from the server — new methods work without an app update."],
            ["2", "Phone syncs to PaySync", "Transactions sync to your PaySync account over your API key. The server re-parses every SMS — client values are never trusted alone."],
            ["3", "Your site verifies", "Call GET /api/v1/verify-payment?senderNumber=…&trxId=…&amount=… and get MATCH or NOT FOUND in milliseconds. Or share a payment link and let the payer do it."],
          ].map(([n, t, d]) => (
            <div key={t} className="card p-6">
              <span className="w-9 h-9 rounded-full bg-[#E2136E] text-white flex items-center justify-center font-bold">{n}</span>
              <h3 className="font-bold text-lg mt-4">{t}</h3>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-10">
        <p className="eyebrow">Features</p>
        <h2 className="text-3xl font-bold tracking-tight mt-2">Everything a payment gateway does — without the gateway.</h2>
        <div className="grid md:grid-cols-3 gap-4 mt-8">
          {features.map((f) => (
            <div key={f.t} className="card p-6">
              <h3 className="font-bold">{f.t}</h3>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Link types */}
      <section id="links" className="max-w-6xl mx-auto px-4 py-10">
        <p className="eyebrow">Payment links</p>
        <h2 className="text-3xl font-bold tracking-tight mt-2">One link. Six ways to get paid.</h2>
        <p className="text-slate-600 mt-2 max-w-2xl">Create a link in the dashboard, share it anywhere, and PaySync handles the checkout — merchant number, TrxID entry, verification and redirect.</p>
        <div className="grid md:grid-cols-3 gap-4 mt-8">
          {linkTypes.map((l) => (
            <div key={l.t} className="card p-6">
              <span className="pill bg-slate-100 text-slate-700">{l.t}</span>
              <p className="text-slate-600 text-sm mt-3 leading-relaxed">{l.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* API / SDK */}
      <section className="bg-[#1E3A5F] text-white mt-10">
        <div className="max-w-6xl mx-auto px-4 py-14 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-pink-300">Developers</p>
            <h2 className="text-3xl font-bold tracking-tight mt-2">Integrate in 5 minutes.</h2>
            <p className="text-slate-300 mt-3">Two keys, one verify call, signed webhooks. Dart and Kotlin SDKs for apps — publishable key only, never the secret.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/docs" className="bg-white text-[#1E3A5F] px-5 py-2.5 rounded-xl font-semibold">API docs</Link>
              <Link href="/sdk" className="border border-white/40 px-5 py-2.5 rounded-xl font-semibold hover:bg-white/10">Dart + Kotlin SDKs</Link>
            </div>
          </div>
          <pre className="bg-slate-900 text-green-200 text-sm rounded-2xl p-5 overflow-x-auto border border-white/10">{`curl "https://YOUR-DOMAIN/api/v1/verify-payment?senderNumber=01712345678&trxId=9AB1234567&amount=500.00&method=bkash" \\
  -H "x-api-key: psk_live_..."

{"matched":true,"transaction":{
  "trxId":"9AB1234567",
  "senderNumber":"01712345678",
  "amountTk":"500.00",
  "methodSlug":"bkash"}}`}</pre>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-4 py-14">
        <p className="eyebrow">FAQ</p>
        <h2 className="text-3xl font-bold tracking-tight mt-2">Questions, answered.</h2>
        <div className="mt-8 space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="card p-5 group">
              <summary className="font-bold cursor-pointer list-none flex justify-between items-center gap-4">{f.q}<span className="text-slate-400 group-open:rotate-45 transition-transform text-xl leading-none">+</span></summary>
              <p className="text-slate-600 text-sm mt-3 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="card p-8 text-center mt-12">
          <h3 className="font-bold text-2xl tracking-tight">Ready to verify payments?</h3>
          <p className="text-slate-600 text-sm mt-2">Create your free account — the first account becomes the admin.</p>
          <Link href="/signup" className="btn-primary inline-block mt-5 px-6 py-3">Sign up free</Link>
        </div>
      </section>
    </div>
  );
}
