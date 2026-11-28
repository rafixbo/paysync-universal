import Link from "next/link";
const methods = [
  { name: "bKash", colour: "#E2136E", desc: "Incoming bKash SMS parsed and verified automatically." },
  { name: "Nagad", colour: "#F6921E", desc: "Nagad received-money SMS — format editable in Admin." },
  { name: "Rocket", colour: "#8C3494", desc: "Rocket / DBBL received SMS — format editable in Admin." },
];
export default function Home() {
  return (
    <div>
      <section className="bg-[#1E3A5F] text-white">
        <div className="max-w-6xl mx-auto px-4 py-16 md:py-24">
          <h1 className="text-4xl md:text-5xl font-bold leading-tight">Verify any payment by SMS.<br />No merchant account needed.</h1>
          <p className="mt-4 text-lg text-slate-200 max-w-2xl">PaySync captures incoming payment SMS on your Android phone, syncs it to the cloud, and lets your website verify a payment by sender + TrxID + amount. Universal — any user can sign up, any payment method can be added.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="bg-[#E2136E] text-white px-6 py-3 rounded-lg font-semibold">Create free account</Link>
            <Link href="/docs" className="bg-white text-[#1E3A5F] px-6 py-3 rounded-lg font-semibold">Read API docs</Link>
          </div>
          <p className="mt-4 text-sm text-slate-300">KYC approval: sign up, submit your KYC (name, phone, NID, date of birth, address), and an admin approves you before your API key becomes active.</p>
        </div>
      </section>
      <section className="max-w-6xl mx-auto px-4 py-14">
        <h2 className="text-2xl font-bold">How it works</h2>
        <div className="grid md:grid-cols-3 gap-4 mt-6">
          {[
            ["1. Android app captures SMS", "The companion app watches for payment SMS (bKash, Nagad, Rocket…) and parses amount, sender, TrxID and balance."],
            ["2. Phone syncs to PaySync", "Transactions sync to your PaySync account over your API key. The server re-parses every SMS — client values are never trusted alone."],
            ["3. Your site verifies", "Call GET /api/v1/verify-payment?senderNumber=…&trxId=…&amount=… and get MATCH or NOT FOUND in milliseconds."],
          ].map(([t, d]) => (
            <div key={t} className="bg-white border rounded-xl p-5"><h3 className="font-bold">{t}</h3><p className="text-slate-600 text-sm mt-2">{d}</p></div>
          ))}
        </div>
        <h2 className="text-2xl font-bold mt-14">Supported methods</h2>
        <p className="text-slate-600 text-sm mt-1">Admins can add more methods and SMS formats from the Admin panel — no code change needed.</p>
        <div className="grid md:grid-cols-3 gap-4 mt-6">
          {methods.map((m) => (
            <div key={m.name} className="bg-white border rounded-xl p-5"><span className="inline-block w-3 h-3 rounded-full" style={{ background: m.colour }} /> <span className="font-bold ml-2">{m.name}</span><p className="text-slate-600 text-sm mt-2">{m.desc}</p></div>
          ))}
        </div>
        <h2 className="text-2xl font-bold mt-14">Live API example</h2>
        <pre className="bg-slate-900 text-green-200 text-sm rounded-xl p-4 overflow-x-auto mt-4">{`curl "https://YOUR-DOMAIN/api/v1/verify-payment?senderNumber=01712345678&trxId=9AB1234567&amount=500.00&method=bkash" \\
  -H "x-api-key: psk_live_..."

{"matched":true,"transaction":{"trxId":"9AB1234567","senderNumber":"01712345678","amountTk":"500.00","methodSlug":"bkash"}}`}</pre>
        <p className="text-slate-600 text-sm mt-3">KYC flow: Sign up → submit KYC → admin approves → API key activates. Until approval, all /api/v1/* calls return 403 KYC_NOT_APPROVED.</p>
        <div className="mt-10 bg-white border rounded-xl p-6 text-center"><h3 className="font-bold text-xl">Ready to verify payments?</h3><Link href="/signup" className="inline-block mt-4 bg-[#E2136E] text-white px-6 py-3 rounded-lg font-semibold">Sign up free</Link></div>
      </section>
    </div>
  );
}
