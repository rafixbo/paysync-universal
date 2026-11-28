"use client";
import { useEffect, useState } from "react";
export default function Admin() {
  const [tab, setTab] = useState("kyc");
  const [methods, setMethods] = useState<any[]>([]);
  const [formats, setFormats] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [kyc, setKyc] = useState<any[]>([]);
  const [kycCounts, setKycCounts] = useState<any>({});
  const [allTx, setAllTx] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [mForm, setMForm] = useState({ slug: "", name: "", colour: "#0F766E", senderHints: "" });
  const [fForm, setFForm] = useState({ methodSlug: "bkash", name: "", senderContains: "", bodyContains: "", regex: "", exampleSms: "", priority: "10" });
  const [testResult, setTestResult] = useState<any>(null);

  async function load() {
    const [m, f, u, k, t] = await Promise.all([
      fetch("/api/admin/methods").then((r) => r.json()),
      fetch("/api/admin/formats").then((r) => r.json()),
      fetch("/api/admin/users").then((r) => r.json()),
      fetch("/api/admin/kyc").then((r) => r.json()),
      fetch("/api/admin/transactions?limit=100").then((r) => r.json()),
    ]);
    if (m.error) { window.location.href = "/login"; return; }
    setMethods(m.items || []); setFormats(f.items || []); setUsers(u.items || []);
    setKyc(k.items || []); setKycCounts(k.counts || {}); setAllTx(t.items || []);
  }
  useEffect(() => { load(); }, []);
  async function testFormat() {
    const r = await fetch("/api/parse-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sms: fForm.exampleSms, methodSlug: fForm.methodSlug }) }).then((x) => x.json());
    setTestResult(r);
  }
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">PaySync</p>
          <h1 className="text-3xl font-bold tracking-tight mt-1">Admin panel</h1>
          <p className="text-sm text-slate-600 mt-1">Approve KYC, add payment methods and SMS formats, manage users.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="pill bg-amber-50 text-amber-700 border border-amber-200">{kycCounts.PENDING || 0} KYC pending</span>
          <span className="pill bg-emerald-50 text-emerald-700 border border-emerald-200">{kycCounts.APPROVED || 0} approved</span>
          <span className="pill bg-red-50 text-red-700 border border-red-200">{kycCounts.REJECTED || 0} rejected</span>
          <span className="pill bg-slate-100 text-slate-600 border border-slate-200">{kycCounts.NOT_SUBMITTED || 0} not submitted</span>
        </div>
      </div>
      <div className="flex gap-2 mt-6 flex-wrap">
        {(["kyc", "methods", "formats", "users", "transactions"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize ${tab === t ? "bg-[#E2136E] text-white" : "bg-white border"}`}>{t === "kyc" ? "KYC queue" : t}</button>
        ))}
      </div>
      {msg && <p className="text-sm mt-4 bg-slate-100 p-3 rounded-lg">{msg}</p>}

      {tab === "kyc" && (
        <div className="mt-6 space-y-4">{kyc.map((u) => (
          <div key={u.id} className="card p-5">
            <div className="flex flex-wrap justify-between gap-2"><div><p className="font-bold">{u.name} · {u.email}</p><p className="text-sm text-slate-600">Phone {u.phone} · KYC: <span className="font-bold">{u.kycStatus}</span> · {u.txCount} tx</p></div>
              {u.kycStatus === "PENDING" && <div className="flex gap-2">
                <button onClick={async () => { const r = await fetch(`/api/admin/kyc/${u.id}/approve`, { method: "POST" }).then((x) => x.json()); setMsg(r.ok ? "Approved." : r.error); load(); }} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-semibold">Approve</button>
                <button onClick={async () => { const reason = prompt("Rejection reason (shown to the user):"); if (!reason) return; const r = await fetch(`/api/admin/kyc/${u.id}/reject`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) }).then((x) => x.json()); setMsg(r.ok ? "Rejected." : r.error); load(); }} className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold">Reject</button>
              </div>}
            </div>
            {u.kyc && u.kyc.fullName && <div className="text-sm mt-3 bg-slate-50 rounded-lg p-3 grid md:grid-cols-2 gap-2">
              <span><b>Name:</b> {u.kyc.fullName}</span><span><b>Phone:</b> {u.kyc.phone}</span>
              <span><b>NID:</b> {u.kyc.nidNumber}</span><span><b>DOB:</b> {u.kyc.dateOfBirth}</span>
              <span className="md:col-span-2"><b>Address:</b> {u.kyc.address}</span>
              <span><b>Submitted:</b> {u.kyc.submittedAt ? new Date(u.kyc.submittedAt).toLocaleString() : "-"}</span>
              {u.kyc.reviewNote && <span><b>Review note:</b> {u.kyc.reviewNote}</span>}
            </div>}
            {u.kycStatus === "NOT_SUBMITTED" && <p className="text-sm text-slate-500 mt-2">Has not submitted KYC yet.</p>}
          </div>))}
          {!kyc.length && <p className="text-slate-500">No users yet.</p>}
        </div>
      )}

      {tab === "methods" && (
        <div className="mt-6 space-y-6">
          <form onSubmit={async (e) => { e.preventDefault(); const r = await fetch("/api/admin/methods", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...mForm, senderHints: mForm.senderHints.split(",").map((s) => s.trim()).filter(Boolean) }) }).then((x) => x.json()); setMsg(r.ok ? "Method added." : r.error); load(); }} className="card p-5 grid md:grid-cols-4 gap-3">
            <input required placeholder="slug e.g. upay" value={mForm.slug} onChange={(e) => setMForm({ ...mForm, slug: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input required placeholder="Name e.g. Upay" value={mForm.name} onChange={(e) => setMForm({ ...mForm, name: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input placeholder="Colour #hex" value={mForm.colour} onChange={(e) => setMForm({ ...mForm, colour: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input placeholder="Sender hints, comma separated" value={mForm.senderHints} onChange={(e) => setMForm({ ...mForm, senderHints: e.target.value })} className="border rounded-lg px-3 py-2" />
            <button className="bg-[#E2136E] text-white px-4 py-2 rounded-lg font-semibold">Add method</button>
          </form>
          {methods.map((m) => (<div key={m.id} className="card p-4 flex justify-between items-center"><span><span className="inline-block w-3 h-3 rounded-full" style={{ background: m.colour }} /> <b className="ml-2">{m.name}</b> <span className="text-slate-500 text-sm">{m.slug} · {m.enabled ? "enabled" : "disabled"}</span></span><span className="flex gap-2"><button onClick={async () => { await fetch(`/api/admin/methods/${m.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !m.enabled }) }); load(); }} className="border px-3 py-1 rounded-lg text-sm">{m.enabled ? "Disable" : "Enable"}</button><button onClick={async () => { if (!confirm("Delete this method?")) return; await fetch(`/api/admin/methods/${m.id}`, { method: "DELETE" }); load(); }} className="border px-3 py-1 rounded-lg text-sm text-red-600">Delete</button></span></div>))}
        </div>
      )}

      {tab === "formats" && (
        <div className="mt-6 space-y-6">
          <form onSubmit={async (e) => { e.preventDefault(); const r = await fetch("/api/admin/formats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fForm, priority: Number(fForm.priority) }) }).then((x) => x.json()); setMsg(r.ok ? "Format added." : r.error); load(); }} className="card p-5 space-y-3">
            <div className="grid md:grid-cols-3 gap-3">
              <select value={fForm.methodSlug} onChange={(e) => setFForm({ ...fForm, methodSlug: e.target.value })} className="border rounded-lg px-3 py-2">{methods.map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}</select>
              <input required placeholder="Format name" value={fForm.name} onChange={(e) => setFForm({ ...fForm, name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Priority (lower = tried first)" value={fForm.priority} onChange={(e) => setFForm({ ...fForm, priority: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Sender contains" value={fForm.senderContains} onChange={(e) => setFForm({ ...fForm, senderContains: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Body contains" value={fForm.bodyContains} onChange={(e) => setFForm({ ...fForm, bodyContains: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <input required placeholder="Regex with named groups (?<amount>...) (?<sender>...) (?<trxId>...) (?<balance>...)" value={fForm.regex} onChange={(e) => setFForm({ ...fForm, regex: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono text-sm" />
            <textarea required placeholder="Example SMS" value={fForm.exampleSms} onChange={(e) => setFForm({ ...fForm, exampleSms: e.target.value })} className="w-full border rounded-lg px-3 py-2" rows={2} />
            <div className="flex gap-2"><button className="bg-[#E2136E] text-white px-4 py-2 rounded-lg font-semibold">Add format</button><button type="button" onClick={testFormat} className="border px-4 py-2 rounded-lg font-semibold">Test with example SMS</button></div>
            {testResult && <pre className="text-sm bg-slate-50 rounded-lg p-3 overflow-x-auto">{JSON.stringify(testResult, null, 2)}</pre>}
          </form>
          {formats.map((f) => (<div key={f.id} className="card p-4"><div className="flex justify-between"><span><b>{f.name}</b> <span className="text-slate-500 text-sm">{f.methodSlug} · priority {f.priority} · {f.enabled ? "enabled" : "disabled"}</span></span><span className="flex gap-2"><button onClick={async () => { await fetch(`/api/admin/formats/${f.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !f.enabled }) }); load(); }} className="border px-3 py-1 rounded-lg text-sm">{f.enabled ? "Disable" : "Enable"}</button><button onClick={async () => { if (!confirm("Delete this format?")) return; await fetch(`/api/admin/formats/${f.id}`, { method: "DELETE" }); load(); }} className="border px-3 py-1 rounded-lg text-sm text-red-600">Delete</button></span></div><code className="text-xs break-all block mt-2 bg-slate-50 p-2 rounded">{f.regex}</code><p className="text-sm text-slate-600 mt-1">{f.exampleSms}</p></div>))}
        </div>
      )}

      {tab === "users" && (
        <div className="mt-6 card p-5 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="py-2">Email</th><th>Phone</th><th>KYC</th><th>Tx</th><th>Admin</th><th></th></tr></thead><tbody>
          {users.map((u) => (<tr key={u.id} className="border-t"><td className="py-2">{u.email}</td><td>{u.phone}</td><td><span className="font-semibold">{u.kycStatus}</span></td><td>{u.txCount}</td><td>{u.isAdmin ? "Yes" : "No"}</td><td className="flex gap-2 py-2"><button onClick={async () => { const np = prompt(`New password for ${u.email} (min 8 characters):`); if (!np) return; if (np.length < 8) { setMsg("Password must be at least 8 characters."); return; } const r = await fetch(`/api/admin/users/${u.id}/reset-password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newPassword: np }) }).then((x) => x.json()); setMsg(r.ok ? `Password reset for ${u.email}. Tell the user their new password.` : (r.error || "Reset failed.")); }} className="border px-2 py-1 rounded text-xs">Reset password</button><button onClick={async () => { await fetch(`/api/admin/users/${u.id}/revoke`, { method: "POST" }); setMsg("API key revoked."); load(); }} className="border px-2 py-1 rounded text-xs">Revoke key</button><button onClick={async () => { await fetch(`/api/admin/users/${u.id}/toggle`, { method: "POST" }); load(); }} className="border px-2 py-1 rounded text-xs">{u.isDisabled ? "Enable" : "Disable"}</button></td></tr>))}
        </tbody></table></div>
      )}

      {tab === "transactions" && (
        <div className="mt-6 card p-5 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="py-2">TrxID</th><th>User</th><th>Method</th><th>Sender</th><th>Amount</th><th>Date</th></tr></thead><tbody>
          {allTx.map((t) => (<tr key={t.id} className="border-t"><td className="py-2 font-mono">{t.trxId}</td><td>{t.userEmail}</td><td>{t.methodSlug}</td><td>{t.senderNumber}</td><td>Tk {t.amountTk}</td><td>{new Date(t.createdAt).toLocaleString()}</td></tr>))}
          {!allTx.length && <tr><td colSpan={6} className="py-4 text-slate-500">No transactions yet.</td></tr>}
        </tbody></table></div>
      )}
    </div>
  );
}
