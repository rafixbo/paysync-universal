"use client";
import { useEffect, useState } from "react";
import { CopyButton } from "@/app/components";

const ALL_METHODS = [
  { slug: "bkash", name: "bKash", colour: "#E2136E" },
  { slug: "nagad", name: "Nagad", colour: "#F6921E" },
  { slug: "rocket", name: "Rocket", colour: "#8C3494" },
];

export default function PayForm({ link, merchantName, merchantPhone, methodName, methodColour }: {
  link: any; merchantName: string; merchantPhone: string | null; methodName: string; methodColour: string;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [amountTk, setAmountTk] = useState("");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<{ trxId: string; amount: string; paidAt: string } | null>(null);
  const [successUrl, setSuccessUrl] = useState<string | null>(null);

  const showAmount = link.type === "DONATION" || link.type === "FLEXIBLE";
  const showQty = link.type === "PRODUCT";
  const maxQty = link.stock !== null ? Math.max(1, link.stock - link.soldCount) : 10;
  const total = link.type === "PRODUCT"
    ? (Number(link.amountTk) * qty).toFixed(2)
    : link.type === "ONE_TIME" || link.type === "INVOICE" || link.type === "SUBSCRIPTION"
      ? link.amountTk
      : amountTk || null;

  // Auto-redirect to the merchant's success URL after a verified payment.
  useEffect(() => {
    if (paid && successUrl) {
      const t = setTimeout(() => {
        window.location.href = `${successUrl}${successUrl.includes("?") ? "&" : "?"}status=success&payment_id=${link.id}&trx_id=${paid.trxId}&amount=${paid.amount}`;
      }, 2500);
      return () => clearTimeout(t);
    }
  }, [paid, successUrl, link.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setBusy(true);
    const r = await fetch(`/api/pay/${link.id}/verify`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senderNumber, trxId, amountTk: amountTk || undefined, qty }),
    }).then((x) => x.json());
    setBusy(false);
    if (r.matched) {
      setPaid({ trxId: r.trx_id, amount: r.amount, paidAt: new Date().toISOString() });
      setSuccessUrl(r.successUrl || null);
      setStep(3);
    } else {
      setMsg(r.message || r.error || "Not found yet — check the TrxID, or wait a moment for the phone to sync, then retry.");
    }
  }

  const steps = ["Send money", "Enter TrxID", "Verified"];
  return (
    <div className="card p-5">
      {/* Stepper */}
      <ol className="flex items-center gap-1 sm:gap-2">
        {steps.map((s, i) => {
          const n = i + 1;
          const done = step > n;
          const current = step === n;
          return (
            <li key={s} className="flex items-center flex-1 last:flex-none">
              <div className="flex items-center gap-2">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${done ? "bg-emerald-600 text-white" : current ? "text-white" : "bg-slate-100 text-slate-500"}`} style={current ? { background: methodColour } : undefined}>
                  {done ? "✓" : n}
                </span>
                <span className={`text-xs sm:text-sm font-semibold whitespace-nowrap ${current ? "text-slate-900" : "text-slate-400"}`}>{s}</span>
              </div>
              {n < 3 && <span className={`flex-1 h-px mx-2 ${step > n ? "bg-emerald-600" : "bg-slate-200"}`} />}
            </li>
          );
        })}
      </ol>

      {/* Step 1 — send money */}
      {step === 1 && (
        <div className="mt-5">
          {/* Payment method tabs — only the link's method is accepted */}
          <div className="flex gap-2" role="tablist" aria-label="Payment method">
            {ALL_METHODS.map((m) => {
              const active = m.slug === link.methodSlug;
              return (
                <button key={m.slug} type="button" disabled={!active} title={active ? `${m.name} — accepted for this link` : `${m.name} is not accepted for this link`}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-colors ${active ? "text-white border-transparent" : "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed"}`}
                  style={active ? { background: m.colour } : undefined}>
                  {m.name}{active ? " ✓" : ""}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-2">Only <b style={{ color: methodColour }}>{methodName}</b> is accepted for this payment link.</p>

          {/* Merchant number — the critical piece: payers must see where to send */}
          {merchantPhone ? (
            <div className="mt-4 rounded-xl p-4" style={{ background: "#FDF2F7", border: `1px solid ${methodColour}33` }}>
              <p className="text-xs font-bold tracking-widest uppercase text-slate-500">Send to this {methodName} number</p>
              <div className="flex items-center justify-between gap-3 mt-1.5">
                <p className="font-mono font-bold text-2xl tracking-wide break-all">{merchantPhone}</p>
                <CopyButton text={merchantPhone} label="Copy number" />
              </div>
              <p className="text-xs text-slate-500 mt-1.5">Merchant: {merchantName} · Tap Copy, then paste it in your {methodName} app.</p>
            </div>
          ) : (
            <div className="mt-4 bg-amber-50 border border-amber-300 rounded-xl p-4">
              <p className="font-bold text-amber-800">Merchant number not set — ask the merchant</p>
              <p className="text-sm text-amber-700 mt-1">This merchant has not saved a payment-receiving phone number, so there is nowhere to send the money. Please contact {merchantName} and ask them to add their {methodName} number.</p>
            </div>
          )}

          <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-bold tracking-widest uppercase text-slate-400">Amount to send</p>
            <p className="text-2xl font-bold mt-1">{total ? `Tk ${total}` : "You choose the amount in the next step"}{link.type === "SUBSCRIPTION" ? ` / ${link.interval}` : ""}</p>
          </div>

          <ol className="mt-4 space-y-2.5 text-sm">
            {[
              `Open your ${methodName} app and tap Send Money.`,
              `Paste the merchant number above${total ? ` and enter Tk ${total}` : " and enter your amount"}.`,
              `Confirm the payment in the ${methodName} app.`,
              `Copy the TrxID from the confirmation SMS / receipt.`,
            ].map((t, i) => (
              <li key={i} className="flex gap-3"><span className="w-6 h-6 rounded-full bg-[#1E3A5F] text-white flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span><span className="text-slate-700">{t}</span></li>
            ))}
          </ol>
          <button type="button" disabled={!merchantPhone} onClick={() => setStep(2)} className="w-full mt-5 py-3 rounded-xl font-semibold text-white disabled:opacity-40" style={{ background: methodColour }}>
            I&apos;ve sent the money — continue →
          </button>
          {!merchantPhone && <p className="text-xs text-amber-700 text-center mt-2">Continue is disabled until the merchant adds their number.</p>}
          {link.cancelUrl && <a href={link.cancelUrl} className="block text-center text-sm text-slate-500 underline mt-3">Cancel payment</a>}
        </div>
      )}

      {/* Step 2 — TrxID form (POST contract unchanged) */}
      {step === 2 && (
        <form onSubmit={submit} className="mt-5 space-y-3">
          {link.type === "DONATION" && link.suggestedAmounts?.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {link.suggestedAmounts.map((a: number) => (
                <button key={a} type="button" onClick={() => setAmountTk(String(a))} className={`border px-3 py-1.5 rounded-lg text-sm font-semibold ${amountTk === String(a) ? "border-[#E2136E] text-[#E2136E] bg-pink-50" : ""}`}>Tk {a}</button>
              ))}
            </div>
          )}
          {showAmount && (
            <label className="label">Amount (Tk){link.minAmountTk ? ` — minimum Tk ${link.minAmountTk}` : ""}
              <input required value={amountTk} onChange={(e) => setAmountTk(e.target.value)} placeholder="e.g. 500" inputMode="decimal" className="input mt-1" />
            </label>
          )}
          {showQty && (
            <label className="label">Quantity (1–{maxQty})
              <input type="number" min={1} max={maxQty} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))} className="input mt-1" />
            </label>
          )}
          {total && <p className="text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">Amount to verify: <b>Tk {total}</b>{link.type === "SUBSCRIPTION" ? ` / ${link.interval}` : ""} · to <b className="font-mono">{merchantPhone || "—"}</b> via {methodName}</p>}
          <input required placeholder="Your sender number (01XXXXXXXXX)" value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} inputMode="tel" className="input" />
          <input required placeholder="TrxID from the payment SMS" value={trxId} onChange={(e) => setTrxId(e.target.value)} className="input font-mono" />
          <button disabled={busy} className="w-full py-3 rounded-xl font-semibold text-white disabled:opacity-50" style={{ background: methodColour }}>
            {busy ? "Verifying…" : "Verify my payment"}
          </button>
          <button type="button" onClick={() => { setMsg(""); setStep(1); }} className="w-full text-sm text-slate-500 underline">← Back to payment instructions</button>
          {msg && <p className="text-sm p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">{msg}</p>}
          {link.cancelUrl && <a href={link.cancelUrl} className="block text-center text-sm text-slate-500 underline">Cancel payment</a>}
        </form>
      )}

      {/* Step 3 — verified */}
      {step === 3 && paid && (
        <div className="mt-5 text-center">
          <span className="w-16 h-16 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-3xl font-bold">✓</span>
          <h3 className="text-2xl font-bold tracking-tight mt-4">Payment verified!</h3>
          <p className="text-slate-600 text-sm mt-1">Matched against the merchant&apos;s synced SMS.</p>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-4 text-left space-y-1.5 text-sm">
            <p className="flex justify-between"><span className="text-slate-500">Amount</span><b>Tk {paid.amount}</b></p>
            <p className="flex justify-between"><span className="text-slate-500">TrxID</span><b className="font-mono">{paid.trxId}</b></p>
            <p className="flex justify-between"><span className="text-slate-500">Method</span><b>{methodName}</b></p>
            <p className="flex justify-between"><span className="text-slate-500">Merchant</span><b>{merchantName}</b></p>
            <p className="flex justify-between"><span className="text-slate-500">Paid at</span><b>{new Date(paid.paidAt).toLocaleString()}</b></p>
          </div>
          {successUrl ? (
            <a href={`${successUrl}${successUrl.includes("?") ? "&" : "?"}status=success&payment_id=${link.id}&trx_id=${paid.trxId}&amount=${paid.amount}`} className="block w-full mt-4 py-3 rounded-xl font-semibold text-white" style={{ background: methodColour }}>Continue →</a>
          ) : (
            <p className="text-sm text-slate-500 mt-4">You can close this page — the merchant has been notified.</p>
          )}
          {successUrl && <p className="text-xs text-slate-400 mt-2">Redirecting to the merchant site…</p>}
        </div>
      )}
    </div>
  );
}
