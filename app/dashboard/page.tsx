"use client";
import { useEffect, useState } from "react";
import { CopyButton, StatusPill, TypeBadge, methodColour } from "@/app/components";
const LINK_TYPES = ["ONE_TIME", "DONATION", "SUBSCRIPTION", "INVOICE", "PRODUCT", "FLEXIBLE"] as const;
const EVENTS = ["payment.received", "payment.verified", "payment.duplicate", "payment.failed", "kyc.approved", "kyc.rejected"];
export default function Dashboard() {
  const [me, setMe] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [tx, setTx] = useState<any[]>([]);
  const [txTotal, setTxTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState(""); const [method, setMethod] = useState("");
  const [apiKey, setApiKey] = useState(""); const [keyMsg, setKeyMsg] = useState(""); const [keyType, setKeyType] = useState("");
  const [allow, setAllow] = useState({ allowedOrigins: "", allowedIps: "" }); const [allowMsg, setAllowMsg] = useState("");
  const [links, setLinks] = useState<any[]>([]);
  const [hooks, setHooks] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [tab, setTab] = useState("overview");
  // KYC form
  const [kyc, setKyc] = useState({ fullName: "", phone: "", nidNumber: "", dateOfBirth: "", address: "", declaration: false });
  const [kycMsg, setKycMsg] = useState("");
  // testers
  const [vForm, setVForm] = useState({ senderNumber: "", trxId: "", amount: "", method: "bkash" });
  const [vResult, setVResult] = useState<any>(null);
  const [sms, setSms] = useState(""); const [parseResult, setParseResult] = useState<any>(null);
  // link form
  const [lf, setLf] = useState<any>({ type: "ONE_TIME", title: "", amount: "", methodSlug: "bkash", description: "", interval: "monthly", minAmount: "", suggestedAmounts: "", invoiceNo: "", customerName: "", customerEmail: "", dueDate: "", productName: "", stock: "", successUrl: "", cancelUrl: "" });
  const [linkMsg, setLinkMsg] = useState("");
  // webhook form
  const [wf, setWf] = useState({ callbackUrl: "", events: ["payment.received", "payment.verified"] });
  const [hookMsg, setHookMsg] = useState(""); const [hookSecret, setHookSecret] = useState("");
  const [manualTx, setManualTx] = useState({ rawSms: "" });
  const [manualMsg, setManualMsg] = useState("");

  async function load() {
    const s = await fetch("/api/dashboard/stats").then((r) => r.json());
    if (s.user) { setMe(s.user); setStats(s.stats); }
    else { window.location.href = "/login"; return; }
    const t = await fetch(`/api/transactions?page=${page}&limit=20&method=${method}&q=${encodeURIComponent(q)}`).then((r) => r.json());
    setTx(t.items || []); setTxTotal(t.total || 0);
    const l = await fetch("/api/payment-links").then((r) => r.json()); setLinks(l.items || []);
    const w = await fetch("/api/webhooks").then((r) => r.json()); setHooks(w.items || []); setDeliveries(w.deliveries || []);
    const al = await fetch("/api/auth/allowlist").then((r) => r.json()); if (al.allowedOrigins) setAllow({ allowedOrigins: (al.allowedOrigins || []).join(", "), allowedIps: (al.allowedIps || []).join(", ") });
  }
  useEffect(() => { load(); }, [page, method]);
  const approved = me?.isAdmin || me?.kycStatus === "APPROVED";

  async function genKey(type: "publishable" | "secret") {
    const r = await fetch("/api/auth/api-key", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) }).then((x) => x.json());
    if (r.apiKey) { setApiKey(r.apiKey); setKeyType(type); setKeyMsg(r.active ? "Key active." : "Key generated but INACTIVE until KYC is approved."); load(); }
    else setKeyMsg(r.error || "Failed.");
  }
  async function revokeKey(type: "publishable" | "secret") {
    await fetch(`/api/auth/api-key?type=${type}`, { method: "DELETE" }); load();
  }
  async function saveAllowlist(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/auth/allowlist", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowedOrigins: allow.allowedOrigins.split(",").map((x) => x.trim()).filter(Boolean), allowedIps: allow.allowedIps.split(",").map((x) => x.trim()).filter(Boolean) }) }).then((x) => x.json());
    setAllowMsg(r.ok ? "Allowlist saved." : r.error || "Failed.");
  }
  async function submitKyc(e: React.FormEvent) {
    e.preventDefault(); setKycMsg("");
    const r = await fetch("/api/kyc/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(kyc) }).then((x) => x.json());
    if (r.ok) { setKycMsg("Submitted — waiting for admin approval."); load(); } else setKycMsg(r.error || "Failed.");
  }
  async function verifyTest(e: React.FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams({ senderNumber: vForm.senderNumber, trxId: vForm.trxId, amount: vForm.amount, method: vForm.method });
    const r = await fetch(`/api/v1/verify-payment?${qs}`, { headers: apiKey ? { "x-api-key": apiKey } : {} }).then((x) => x.json());
    setVResult(r);
  }
  async function parseTest() {
    const r = await fetch("/api/parse-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sms }) }).then((x) => x.json());
    setParseResult(r);
  }
  async function createLink(e: React.FormEvent) {
    e.preventDefault(); setLinkMsg("");
    const body: any = { ...lf };
    if (lf.suggestedAmounts) body.suggestedAmounts = lf.suggestedAmounts.split(",").map((s: string) => Number(s.trim())).filter(Boolean);
    if (lf.stock) body.stock = Number(lf.stock);
    const r = await fetch("/api/payment-links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((x) => x.json());
    if (r.ok) { setLinkMsg(`Link created: ${r.url}`); load(); } else setLinkMsg(r.error || "Failed.");
  }
  async function createHook(e: React.FormEvent) {
    e.preventDefault(); setHookMsg(""); setHookSecret("");
    const r = await fetch("/api/webhooks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wf) }).then((x) => x.json());
    if (r.ok) { setHookSecret(r.secret || ""); setHookMsg("Webhook created — copy the secret now, it is shown only once."); load(); } else setHookMsg(r.error || "Failed.");
  }
  async function addManualTx(e: React.FormEvent) {
    e.preventDefault(); setManualMsg("");
    const r = await fetch("/api/transactions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rawSms: manualTx.rawSms }) }).then((x) => x.json());
    if (r.ok) { setManualMsg("Transaction added."); load(); } else setManualMsg(r.error || "Failed.");
  }
  if (!me) return <div className="max-w-6xl mx-auto px-4 py-16">Loading…</div>;
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard — {me.name}</h1>
        <div className="flex gap-2">
          {me.isAdmin && <a href="/admin" className="bg-[#1E3A5F] text-white px-4 py-2 rounded-lg text-sm font-semibold">Admin panel</a>}
          <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/login"; }} className="border px-4 py-2 rounded-lg text-sm">Log out</button>
        </div>
      </div>

      {/* KYC card */}
      <div className={`mt-6 border rounded-xl p-5 ${approved ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-300"}`}>
        <h2 className="font-bold">KYC — {me.kycStatus} {approved && "✓ Approved"}</h2>
        {me.isAdmin && <p className="text-sm text-slate-600 mt-1">Admin accounts are auto-approved and exempt from KYC.</p>}
        {!approved && me.kycStatus === "PENDING" && <p className="text-sm mt-1">Waiting for admin approval. Your API key is INACTIVE until approval — /api/v1/* returns 403 KYC_NOT_APPROVED.</p>}
        {!approved && (me.kycStatus === "NOT_SUBMITTED" || me.kycStatus === "REJECTED") && (
          <form onSubmit={submitKyc} className="mt-4 space-y-3">
            {me.kycStatus === "REJECTED" && me.kycReviewNote && <p className="text-sm bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg">Rejected — admin reason: {me.kycReviewNote}. Please correct and resubmit.</p>}
            <div className="grid md:grid-cols-2 gap-3">
              <input required placeholder="Full name" value={kyc.fullName} onChange={(e) => setKyc({ ...kyc, fullName: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Phone (01XXXXXXXXX)" value={kyc.phone} onChange={(e) => setKyc({ ...kyc, phone: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="NID number" value={kyc.nidNumber} onChange={(e) => setKyc({ ...kyc, nidNumber: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required type="date" value={kyc.dateOfBirth} onChange={(e) => setKyc({ ...kyc, dateOfBirth: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Address" value={kyc.address} onChange={(e) => setKyc({ ...kyc, address: e.target.value })} className="border rounded-lg px-3 py-2 md:col-span-2" />
            </div>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={kyc.declaration} onChange={(e) => setKyc({ ...kyc, declaration: e.target.checked })} className="mt-1" /> I declare the information above is true and belongs to me.</label>
            <button className="bg-[#E2136E] text-white px-5 py-2 rounded-lg font-semibold">Submit KYC</button>
            {kycMsg && <p className="text-sm">{kycMsg}</p>}
          </form>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mt-6">
        <div className="card p-4"><p className="text-slate-500 text-sm">Total transactions</p><p className="text-2xl font-bold">{stats?.total ?? 0}</p></div>
        <div className="card p-4"><p className="text-slate-500 text-sm">Today</p><p className="text-2xl font-bold">{stats?.today ?? 0}</p></div>
        <div className="card p-4"><p className="text-slate-500 text-sm">Payment links</p><p className="text-2xl font-bold">{links.length}</p></div>
      </div>

      {/* API keys — scoped */}
      <div className="card p-5 mt-6">
        <h2 className="font-bold">API keys {approved ? <span className="text-green-700 text-sm">ACTIVE</span> : <span className="text-amber-700 text-sm">INACTIVE — KYC not approved</span>}</h2>
        <p className="text-sm text-slate-600 mt-1">Endpoint: <code>{baseUrl}/api/v1</code> · Your phone: <code>{me.phone}</code></p>
        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div className="border rounded-xl p-4">
            <p className="font-bold">Publishable key <span className="text-sm font-normal text-slate-500">(pk_live_…)</span></p>
            <p className="text-sm text-slate-600 mt-1">Safe in Flutter/Kotlin apps. Read-only: verify-payment, link status, formats, live events. 30/min.</p>
            <p className="text-sm mt-2">Current: <code>{me.publishableKeyPrefix ? me.publishableKeyPrefix + "…" : "none yet"}</code></p>
            <div className="flex gap-2 mt-3"><button onClick={() => genKey("publishable")} className="bg-[#1E3A5F] text-white px-3 py-2 rounded-lg text-sm font-semibold">{me.publishableKeyPrefix ? "Rotate" : "Generate"}</button><button onClick={() => revokeKey("publishable")} className="border px-3 py-2 rounded-lg text-sm">Revoke</button></div>
          </div>
          <div className="border border-red-300 bg-red-50 rounded-xl p-4">
            <p className="font-bold">Secret key <span className="text-sm font-normal text-slate-500">(sk_live_…)</span></p>
            <p className="text-sm text-red-700 mt-1 font-semibold">Never put this in an app / APK — it will be stolen. Server-side only: ingest, sync, create links.</p>
            <p className="text-sm mt-2">Current: <code>{me.secretKeyPrefix ? me.secretKeyPrefix + "…" : "none yet"}</code></p>
            <div className="flex gap-2 mt-3"><button onClick={() => genKey("secret")} className="bg-red-600 text-white px-3 py-2 rounded-lg text-sm font-semibold">{me.secretKeyPrefix ? "Rotate" : "Generate"}</button><button onClick={() => revokeKey("secret")} className="border px-3 py-2 rounded-lg text-sm">Revoke</button></div>
          </div>
        </div>
        {apiKey && <div className="mt-3 bg-amber-50 border border-amber-300 rounded-lg p-3"><p className="text-sm font-semibold">{keyType === "publishable" ? "Publishable" : "Secret"} key — shown ONCE, copy it now:</p><code className="text-sm break-all">{apiKey}</code></div>}
        {keyMsg && <p className="text-sm mt-2">{keyMsg}</p>}
        <form onSubmit={saveAllowlist} className="mt-5 border-t pt-4">
          <h3 className="font-bold text-sm">IP / origin allowlist (optional — enforced on /api/v1/* when set)</h3>
          <div className="grid md:grid-cols-2 gap-3 mt-2">
            <input placeholder="Allowed IPs, comma separated" value={allow.allowedIps} onChange={(e) => setAllow({ ...allow, allowedIps: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
            <input placeholder="Allowed origins, comma separated e.g. https://example.com" value={allow.allowedOrigins} onChange={(e) => setAllow({ ...allow, allowedOrigins: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" />
          </div>
          <button className="mt-2 border px-4 py-2 rounded-lg text-sm font-semibold">Save allowlist</button>
          {allowMsg && <p className="text-sm mt-1">{allowMsg}</p>}
        </form>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mt-8 flex-wrap">
        {["overview", "links", "webhooks"].map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize ${tab === t ? "bg-[#E2136E] text-white" : "bg-white border"}`}>{t === "links" ? "Payment links" : t}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="mt-6 space-y-6">
          <div className="card p-5">
            <h2 className="font-bold">Verify-payment tester {approved ? "" : "(blocked until KYC approved)"}</h2>
            <form onSubmit={verifyTest} className="grid md:grid-cols-4 gap-3 mt-3">
              <input required placeholder="Sender 01XXXXXXXXX" value={vForm.senderNumber} onChange={(e) => setVForm({ ...vForm, senderNumber: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="TrxID" value={vForm.trxId} onChange={(e) => setVForm({ ...vForm, trxId: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Amount e.g. 500.00" value={vForm.amount} onChange={(e) => setVForm({ ...vForm, amount: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={vForm.method} onChange={(e) => setVForm({ ...vForm, method: e.target.value })} className="border rounded-lg px-3 py-2"><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option></select>
              <button disabled={!approved} className="bg-[#E2136E] text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-40">Check</button>
            </form>
            {!approved && <p className="text-sm text-amber-700 mt-2">KYC gate: verify-tester is disabled until your KYC is approved.</p>}
            {vResult && <pre className={`mt-3 text-sm rounded-lg p-3 overflow-x-auto ${vResult.matched ? "bg-green-50" : "bg-red-50"}`}>{JSON.stringify(vResult, null, 2)}</pre>}
            <p className="text-xs text-slate-500 mt-2">Tip: paste your generated API key into the tester by generating a key above — the tester sends it as x-api-key. Without a key it returns 401.</p>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">SMS parser tester <span className="text-sm font-normal text-slate-500">(works before KYC — format test only)</span></h2>
            <textarea rows={3} placeholder="Paste a payment SMS here…" value={sms} onChange={(e) => setSms(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-3" />
            <button onClick={parseTest} className="mt-2 bg-[#1E3A5F] text-white px-4 py-2 rounded-lg text-sm font-semibold">Parse SMS</button>
            {parseResult && <pre className="mt-3 text-sm bg-slate-50 rounded-lg p-3 overflow-x-auto">{JSON.stringify(parseResult, null, 2)}</pre>}
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Add a transaction manually (paste SMS — server re-parses it)</h2>
            <form onSubmit={addManualTx} className="flex gap-2 mt-3"><input required placeholder="Paste payment SMS…" value={manualTx.rawSms} onChange={(e) => setManualTx({ rawSms: e.target.value })} className="flex-1 border rounded-lg px-3 py-2" /><button className="bg-[#E2136E] text-white px-4 py-2 rounded-lg font-semibold">Add</button></form>
            {manualMsg && <p className="text-sm mt-2">{manualMsg}</p>}
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Transactions ({txTotal})</h2>
            <div className="flex gap-2 mt-3 flex-wrap">
              <input placeholder="Search TrxID / sender…" value={q} onChange={(e) => setQ(e.target.value)} className="border rounded-lg px-3 py-2" />
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="border rounded-lg px-3 py-2"><option value="">All methods</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option></select>
              <button onClick={load} className="border px-4 py-2 rounded-lg text-sm">Search</button>
            </div>
            <div className="overflow-x-auto mt-3"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="py-2">TrxID</th><th>Method</th><th>Sender</th><th>Amount</th><th>Date</th></tr></thead><tbody>
              {tx.map((t) => (<tr key={t.id} className="border-t"><td className="py-2 font-mono">{t.trxId}</td><td>{t.methodSlug}</td><td>{t.senderNumber}</td><td>Tk {t.amountTk}</td><td>{new Date(t.createdAt).toLocaleString()}</td></tr>))}
              {!tx.length && <tr><td colSpan={5} className="py-4 text-slate-500">No transactions yet.</td></tr>}
            </tbody></table></div>
            <div className="flex gap-2 mt-3"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="border px-3 py-1 rounded-lg text-sm disabled:opacity-40">Prev</button><span className="text-sm py-1">Page {page}</span><button onClick={() => setPage(page + 1)} className="border px-3 py-1 rounded-lg text-sm">Next</button></div>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Android setup</h2>
            <ol className="list-decimal ml-5 text-sm text-slate-700 mt-2 space-y-1">
              <li>Install the PaySync companion app (see <a className="underline" href="/docs">Docs</a> / android/README.md).</li>
              <li>Endpoint: <code>{baseUrl}/api/v1</code></li>
              <li>API key: generate above and paste it in the app.</li>
              <li>Phone: <code>{me.phone}</code> — the app verifies it with POST /api/v1/verify.</li>
              <li>Grant SMS permission; incoming payment SMS will sync automatically.</li>
            </ol>
          </div>
        </div>
      )}

      {tab === "links" && (
        <div className="mt-6 space-y-6">
          <div className="card p-5">
            <h2 className="font-bold text-lg">Create a payment link {approved ? "" : "(blocked until KYC approved)"}</h2>
            <p className="text-sm text-slate-500 mt-1">The preview on the right is what your payer will see on the checkout page.</p>
            <div className="grid lg:grid-cols-2 gap-6 mt-4">
              <form onSubmit={createLink} className="grid md:grid-cols-2 gap-3 content-start">
                <label className="text-sm font-semibold">Type
                  <select value={lf.type} onChange={(e) => setLf({ ...lf, type: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2">
                    {LINK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select></label>
                <label className="text-sm font-semibold">Method
                  <select value={lf.methodSlug} onChange={(e) => setLf({ ...lf, methodSlug: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2"><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option></select></label>
                <input placeholder="Title" value={lf.title} onChange={(e) => setLf({ ...lf, title: e.target.value })} className="border rounded-lg px-3 py-2" />
                {(lf.type === "ONE_TIME" || lf.type === "SUBSCRIPTION" || lf.type === "PRODUCT") && <input required placeholder="Amount / price (Tk)" value={lf.amount} onChange={(e) => setLf({ ...lf, amount: e.target.value })} className="border rounded-lg px-3 py-2" />}
                {lf.type === "DONATION" && (<><input placeholder="Min amount (optional)" value={lf.minAmount} onChange={(e) => setLf({ ...lf, minAmount: e.target.value })} className="border rounded-lg px-3 py-2" /><input placeholder="Suggested amounts, comma separated e.g. 100,500,1000" value={lf.suggestedAmounts} onChange={(e) => setLf({ ...lf, suggestedAmounts: e.target.value })} className="border rounded-lg px-3 py-2" /></>)}
                {lf.type === "SUBSCRIPTION" && <label className="text-sm font-semibold">Interval<select value={lf.interval} onChange={(e) => setLf({ ...lf, interval: e.target.value })} className="mt-1 w-full border rounded-lg px-3 py-2"><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>}
                {lf.type === "INVOICE" && (<><input placeholder="Invoice no (optional, auto if blank)" value={lf.invoiceNo} onChange={(e) => setLf({ ...lf, invoiceNo: e.target.value })} className="border rounded-lg px-3 py-2" /><input placeholder="Customer name" value={lf.customerName} onChange={(e) => setLf({ ...lf, customerName: e.target.value })} className="border rounded-lg px-3 py-2" /><input placeholder="Customer email" value={lf.customerEmail} onChange={(e) => setLf({ ...lf, customerEmail: e.target.value })} className="border rounded-lg px-3 py-2" /><input type="date" value={lf.dueDate} onChange={(e) => setLf({ ...lf, dueDate: e.target.value })} className="border rounded-lg px-3 py-2" /><input placeholder="Amount (must equal line-item sum if items given)" value={lf.amount} onChange={(e) => setLf({ ...lf, amount: e.target.value })} className="border rounded-lg px-3 py-2" /></>)}
                {lf.type === "PRODUCT" && (<><input placeholder="Product name" value={lf.productName} onChange={(e) => setLf({ ...lf, productName: e.target.value })} className="border rounded-lg px-3 py-2" /><input placeholder="Stock (optional)" value={lf.stock} onChange={(e) => setLf({ ...lf, stock: e.target.value })} className="border rounded-lg px-3 py-2" /></>)}
                <input placeholder="Description" value={lf.description} onChange={(e) => setLf({ ...lf, description: e.target.value })} className="border rounded-lg px-3 py-2 md:col-span-2" />
                <input placeholder="Success URL (optional)" value={lf.successUrl} onChange={(e) => setLf({ ...lf, successUrl: e.target.value })} className="border rounded-lg px-3 py-2" />
                <input placeholder="Cancel URL (optional)" value={lf.cancelUrl} onChange={(e) => setLf({ ...lf, cancelUrl: e.target.value })} className="border rounded-lg px-3 py-2" />
                <button disabled={!approved} className="bg-[#E2136E] text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-40 md:col-span-2">Create link</button>
              </form>
              {/* Live preview — what the payer sees */}
              <div>
                <p className="text-xs font-bold tracking-widest uppercase text-slate-400">Live preview — payer checkout</p>
                <div className="border border-slate-200 rounded-2xl overflow-hidden mt-2 shadow-sm">
                  <div className="bg-[#1E3A5F] text-white px-4 py-3 flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-white text-[#1E3A5F] flex items-center justify-center font-bold">{(me.name || "P").charAt(0)}</span>
                    <div className="min-w-0"><p className="font-bold text-sm leading-tight truncate">{me.name || "Your name"}</p><p className="text-[11px] text-slate-300">PaySync Secure Checkout</p></div>
                    <span className="ml-auto text-white text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: methodColour(lf.methodSlug) }}>{lf.methodSlug}</span>
                  </div>
                  <div className="p-4 bg-white">
                    <p className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Amount to pay</p>
                    <p className="text-3xl font-bold mt-0.5">{lf.type === "DONATION" || lf.type === "FLEXIBLE" ? "You choose" : lf.amount ? `Tk ${lf.amount}` : "Tk —"}{lf.type === "SUBSCRIPTION" && lf.amount ? ` / ${lf.interval}` : ""}</p>
                    <p className="font-bold text-sm mt-3">{lf.type === "PRODUCT" ? (lf.productName || "Product name") : (lf.title || "Link title")}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{lf.description || "Your description shows here."}</p>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mt-3 flex items-center justify-between gap-2">
                      <div><p className="text-[11px] text-slate-500 font-semibold">Send to ({lf.methodSlug})</p><p className="font-mono font-bold">{me.phone || "01XXXXXXXXX"}</p></div>
                      <span className="text-[11px] font-bold bg-[#1E3A5F] text-white px-2.5 py-1.5 rounded-lg">Copy</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-3 text-center">1 Send money · 2 Enter TrxID · 3 Verified</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-2">Payers see your phone number on the checkout — that is how they know where to send the money.</p>
              </div>
            </div>
            {linkMsg && <p className="text-sm mt-3 break-all bg-green-50 border border-green-200 text-green-800 p-3 rounded-xl">{linkMsg}</p>}
            {!approved && <p className="text-sm text-amber-700 mt-2">KYC gate: link creation is blocked until your KYC is approved.</p>}
          </div>
          <div>
            <h2 className="font-bold text-lg">Your payment links ({links.length})</h2>
            <div className="grid md:grid-cols-2 gap-4 mt-3">
              {links.map((l) => (
                <div key={l.id} className="card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <TypeBadge type={l.type} />
                    <StatusPill status={l.status} />
                  </div>
                  <p className="font-bold mt-3 truncate">{l.title}</p>
                  <p className="text-2xl font-bold mt-1">Tk {l.amountTk}{l.type === "SUBSCRIPTION" ? <span className="text-sm font-semibold text-slate-500"> / {l.interval}</span> : ""}</p>
                  <p className="text-sm text-slate-600 mt-1">{l.type === "SUBSCRIPTION" ? `Cycle ${l.cycleNumber} · ${l.paymentsCount} paid · next due ${l.nextDueAt ? new Date(l.nextDueAt).toLocaleDateString() : "-"}` : l.type === "PRODUCT" ? `Sold ${l.soldCount}${l.stock !== null ? ` / ${l.stock}` : ""}` : l.type === "INVOICE" ? `${l.invoiceNo || ""} · due ${l.dueDate || "-"}` : `${l.paymentsCount} payment(s)`}</p>
                  <p className="text-xs text-slate-400 mt-2 break-all">{baseUrl}/pay/{l.id}</p>
                  <div className="flex gap-2 mt-3">
                    <CopyButton text={`${baseUrl}/pay/${l.id}`} label="Copy link" />
                    <a href={`/pay/${l.id}`} target="_blank" rel="noreferrer" className="border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-bold hover:border-slate-400">Open link ↗</a>
                    <span className="ml-auto text-xs font-bold px-2 py-1.5 rounded-full text-white" style={{ background: methodColour(l.methodSlug) }}>{l.methodSlug}</span>
                  </div>
                </div>
              ))}
              {!links.length && <div className="card p-5 md:col-span-2 text-slate-500 text-sm">No links yet — create your first one above. It appears here with a copyable URL.</div>}
            </div>
          </div>
        </div>
      )}

{tab === "webhooks" && (
        <div className="mt-6 space-y-6">
          <div className="card p-5">
            <h2 className="font-bold">Webhooks — callback URL {approved ? "" : "(blocked until KYC approved)"}</h2>
            <form onSubmit={createHook} className="mt-3 space-y-3">
              <input required placeholder="https://your-site.com/paysync-webhook" value={wf.callbackUrl} onChange={(e) => setWf({ ...wf, callbackUrl: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              <div className="flex flex-wrap gap-3">{EVENTS.map((ev) => (<label key={ev} className="text-sm flex items-center gap-1"><input type="checkbox" checked={wf.events.includes(ev)} onChange={(e) => setWf({ ...wf, events: e.target.checked ? [...wf.events, ev] : wf.events.filter((x) => x !== ev) })} /> {ev}</label>))}</div>
              <button disabled={!approved} className="bg-[#1E3A5F] text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-40">Add webhook</button>
            </form>
            {hookMsg && <p className="text-sm mt-2">{hookMsg}</p>}
            {hookSecret && <div className="mt-3 bg-amber-50 border border-amber-300 rounded-lg p-3"><p className="text-sm font-semibold">Webhook secret — shown ONCE, copy it now:</p><code className="text-sm break-all">{hookSecret}</code></div>}
            <div className="mt-4 space-y-2">{hooks.map((h) => (
              <div key={h.id} className="border rounded-lg p-3 text-sm flex flex-wrap gap-3 items-center justify-between">
                <span><code className="break-all">{h.callbackUrl}</code> · {h.events.join(", ")} · {h.enabled ? "enabled" : "disabled"}</span>
                <span className="flex gap-2">
                  <button onClick={async () => { const r = await fetch(`/api/webhooks/${h.id}/test`, { method: "POST" }).then((x) => x.json()); setHookMsg(r.ok ? "Test event sent — see delivery log." : r.error); load(); }} className="border px-3 py-1 rounded-lg">Test</button>
                  <button onClick={async () => { const r = await fetch(`/api/webhooks/${h.id}/regenerate`, { method: "POST" }).then((x) => x.json()); if (r.secret) setHookSecret(r.secret); load(); }} className="border px-3 py-1 rounded-lg">Regenerate secret</button>
                  <button onClick={async () => { await fetch(`/api/webhooks/${h.id}`, { method: "DELETE" }); load(); }} className="border px-3 py-1 rounded-lg text-red-600">Delete</button>
                </span>
              </div>))}
              {!hooks.length && <p className="text-sm text-slate-500 mt-2">No webhooks yet.</p>}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Delivery log</h2>
            <div className="overflow-x-auto mt-3"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="py-2">Event</th><th>URL</th><th>Status</th><th>Code</th><th>Attempts</th><th>Next retry</th><th></th></tr></thead><tbody>
              {deliveries.map((d) => (<tr key={d.id} className="border-t"><td className="py-2">{d.event}</td><td className="break-all max-w-[220px]">{d.url}</td><td className="font-semibold">{d.status}</td><td>{d.statusCode ?? "-"}</td><td>{d.attempts}</td><td>{d.nextRetryAt ? new Date(d.nextRetryAt).toLocaleString() : "-"}</td><td>{d.status === "failed" && <button onClick={async () => { await fetch(`/api/webhooks/deliveries/${d.id}/retry`, { method: "POST" }); load(); }} className="border px-2 py-1 rounded text-xs">Retry</button>}</td></tr>))}
              {!deliveries.length && <tr><td colSpan={7} className="py-4 text-slate-500">No deliveries yet. Use Test on a webhook.</td></tr>}
            </tbody></table></div>
          </div>
        </div>
      )}
    </div>
  );
}
