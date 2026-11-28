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
      <div className="text-center">
        <span className="inline-flex w-12 h-12 rounded-2xl bg-[#E2136E] text-white items-center justify-center text-2xl font-bold">P</span>
        <h1 className="text-3xl font-bold tracking-tight mt-4">Welcome back</h1>
        <p className="text-slate-600 text-sm mt-1">Log in to your PaySync dashboard.</p>
      </div>
      <form onSubmit={submit} className="card p-6 mt-8 space-y-4">
        {err && <p className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-xl">{err}</p>}
        <label className="label">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input mt-1" /></label>
        <label className="label">Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className="input mt-1" /></label>
        <button disabled={busy} className="btn-primary w-full">{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-sm text-slate-600 text-center">No account? <Link href="/signup" className="text-[#E2136E] font-semibold">Sign up free</Link></p>
      </form>
      <p className="text-xs text-slate-500 text-center mt-4">Forgot password? Ask the site admin to reset it from Admin → Users.</p>
      <p className="text-xs text-slate-400 text-center mt-1">Secured by PaySync · Sessions are httpOnly cookies.</p>
    </div>
  );
}
