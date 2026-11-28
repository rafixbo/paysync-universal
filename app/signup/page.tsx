"use client";
import { useState } from "react";
import Link from "next/link";
export default function Signup() {
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone, password }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "Signup failed"); return; }
    window.location.href = "/dashboard";
  }
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="text-center">
        <span className="inline-flex w-12 h-12 rounded-2xl bg-[#E2136E] text-white items-center justify-center text-2xl font-bold">P</span>
        <h1 className="text-3xl font-bold tracking-tight mt-4">Create the owner account</h1>
        <p className="text-slate-600 text-sm mt-1">Personal instance — this one account is the owner and admin. Signups close after it exists.</p>
      </div>
      <form onSubmit={submit} className="card p-6 mt-8 space-y-4">
        {err && <p className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-xl">{err}</p>}
        <label className="label">Full name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="input mt-1" /></label>
        <label className="label">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input mt-1" /></label>
        <label className="label">Phone — your payment-receiving number<input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className="input mt-1" /></label>
        <label className="label">Password (min 8 characters)<input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="input mt-1" /></label>
        <button disabled={busy} className="btn-primary w-full">{busy ? "Creating…" : "Create account"}</button>
        <p className="text-sm text-slate-600 text-center">Already have an account? <Link href="/login" className="text-[#E2136E] font-semibold">Log in</Link></p>
      </form>
      <div className="card p-4 mt-4 text-xs text-slate-600 space-y-1">
        <p><b>What happens next:</b> you are the owner and admin, auto-approved — no KYC queue. Your API key is ready in the dashboard.</p>
        <p>Your phone number is shown on your payment links — it is how payers know where to send money.</p>
      </div>
    </div>
  );
}
