"use client";
import { useState } from "react";
import Link from "next/link";
export default function Login() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "Login failed"); return; }
    window.location.href = "/dashboard";
  }
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <h1 className="text-2xl font-bold">Log in</h1>
      <form onSubmit={submit} className="bg-white border rounded-xl p-6 mt-6 space-y-4">
        {err && <p className="bg-red-50 text-red-700 text-sm p-3 rounded-lg">{err}</p>}
        <label className="block text-sm font-semibold">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
        <label className="block text-sm font-semibold">Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
        <button disabled={busy} className="w-full bg-[#E2136E] text-white py-2.5 rounded-lg font-semibold">{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-sm text-slate-600">No account? <Link href="/signup" className="text-[#E2136E] font-semibold">Sign up</Link></p>
      </form>
    </div>
  );
}
