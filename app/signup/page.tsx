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
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="text-slate-600 text-sm mt-2">The first account registered becomes the admin. After signup you will submit KYC — your API key stays inactive until an admin approves it.</p>
      <form onSubmit={submit} className="bg-white border rounded-xl p-6 mt-6 space-y-4">
        {err && <p className="bg-red-50 text-red-700 text-sm p-3 rounded-lg">{err}</p>}
        <label className="block text-sm font-semibold">Full name<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
        <label className="block text-sm font-semibold">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
        <label className="block text-sm font-semibold">Phone (your payment-receiving number)<input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
        <label className="block text-sm font-semibold">Password (min 8 characters)<input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
        <button disabled={busy} className="w-full bg-[#E2136E] text-white py-2.5 rounded-lg font-semibold">{busy ? "Creating…" : "Create account"}</button>
        <p className="text-sm text-slate-600">Already have an account? <Link href="/login" className="text-[#E2136E] font-semibold">Log in</Link></p>
      </form>
    </div>
  );
}
