"use client";
import { useEffect, useState } from "react";
import { CopyButton, MethodLogo, StatusPill, TypeBadge } from "@/app/components";

const ALL_METHODS = [
  { slug: "bkash", name: "bKash", colour: "#E2136E" },
  { slug: "nagad", name: "Nagad", colour: "#F6921E" },
  { slug: "rocket", name: "Rocket", colour: "#8C3494" },
];

export default function PayForm({ link, merchantName, merchantPhone, methodName, methodColour, methods }: {
  link: any; merchantName: string; merchantPhone: string | null; methodName: string; methodColour: string;
  methods?: { slug: string; name: string; colour: string }[];
}) {
  // stage 0 = pick method + Pay button (UddoktaPay style), 1 = send money,
  // 2 = enter TrxID, 3 = verified.
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0);
  const [panel, setPanel] = useState<null | "support" | "faq" | "details">(null);
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [amountTk, setAmountTk] = useState("");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<{ trxId: string; amount: string; paidAt: string } | null>(null);
  const [successUrl, setSuccessUrl] = useState<string | null>(null);

  const methodList = (methods && methods.length > 0 ? methods : ALL_METHODS);
  const showAmount = link.type === "DONATION" || link.type === "FLEXIBLE";
  const showQty = link.type === "PRODUCT";
  const maxQty = link.stock !== null ? Math.max(1, link.stock - link.soldCount) : 10;
  const total = link.type === "PRODUCT"
    ? (Number(link.amountTk) * qty).toFixed(2)
    : link.type === "ONE_TIME" || link.type === "INVOICE" || link.type === "SUBSCRIPTION"
      ? link.amountTk
      : amountTk || null;
  const title = link.type === "PRODUCT" ? link.productName : link.title;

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
      setStage(3);
    } else {
      setMsg(r.message || r.error || "Not found yet — check the TrxID, or wait a moment for the phone to sync, then retry.");
    }
  }

  const steps = ["Send money", "Enter TrxID", "Verified"];
  const pill = (key: "support" | "faq" | "details", label: string, icon: string) => (
    <button
      type="button"
      onClick={() => setPanel(panel === key ? null : key)}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-colors ${panel === key ? "bg-[#1E3A5F] text-white border-[#1E3A5F]" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"}`}
    >
      <span className="text-sm leading-none">{icon}</span>{label}
    </button>
  );

  return (
    <div className="px-5 pb-6 pt-4">
      {/* Merchant header — UddoktaPay style */}
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-full bg-[#1E3A5F] text-white flex items-center justify-center shrink-0" style={{ fontSize: 22 }}>
          <svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor" aria-hidden="true"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" /></svg>
        </span>
        <p className="font-bold text-lg leading-tight truncate">{merchantName}</p>
      </div>
      <div className="flex gap-2 mt-3">
        {pill("support", "Support", "◉")}
        {pill("faq", "FAQ", "?")}
        {pill("details", "Details", "i")}
      </div>

      {/* Toggle panels */}
      {panel === "support" && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-3 text-sm">
          <p className="font-bold">Need help with this payment?</p>
          {merchantPhone ? (
            <p className="text-slate-600 mt-1">Call or message the merchant: <a href={`tel:${merchantPhone}`} className="font-mono font-bold text-slate-900">{merchantPhone}</a> <span className="inline-block align-middle"><CopyButton text={merchantPhone} label="Copy" /></span></p>
          ) : (
            <p className="text-slate-600 mt-1">The merchant has not shared a contact number on this link.</p>
          )}
          <p className="text-slate-500 text-xs mt-2">Never share your bKash/Nagad/Rocket PIN or any OTP with anyone — not even the merchant.</p>
        </div>
      )}
      {panel === "faq" && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-3 text-sm">
          <p className="font-bold">How does this payment work?</p>
          <ol className="mt-2 space-y-1.5 text-slate-600 list-decimal list-inside">
            <li>Pick the payment method below and tap Pay — you will see the merchant&apos;s number.</li>
            <li>Send the exact amount from your {methodName} app and copy the TrxID from the confirmation SMS.</li>
            <li>Enter your sender number + TrxID here. PaySync matches it against the merchant&apos;s synced SMS and verifies instantly.</li>
          </ol>
        </div>
      )}
      {panel === "details" && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-3 text-sm">
          <p className="text-xs font-bold tracking-widest uppercase text-slate-400">Order summary</p>
          <p className="font-bold mt-1.5">{title}</p>
          {link.description && <p className="text-slate-600 mt-0.5">{link.description}</p>}
          {link.type === "INVOICE" && (
            <div className="mt-2 space-y-1">
              <p>Invoice: <b>{link.invoiceNo}</b></p>
              {link.customerName && <p>Customer: {link.customerName}</p>}
              {link.dueDate && <p>Due: {new Date(link.dueDate).toLocaleDateString()}</p>}
              {link.lineItems?.length > 0 && (
                <ul className="pt-1 space-y-1">
                  {link.lineItems.map((it: any, i: number) => (
                    <li key={i} className="flex justify-between gap-3"><span className="text-slate-600">{it.label}</span><b>Tk {it.amountTk}</b></li>
                  ))}
                  <li className="flex justify-between gap-3 border-t border-slate-200 pt-1"><span>Total</span><b>Tk {link.amountTk}</b></li>
                </ul>
              )}
            </div>
          )}
          {link.type === "PRODUCT" && (
            <p className="mt-2">Price: Tk {link.amountTk} each{link.stock !== null ? ` · ${Math.max(0, link.stock - link.soldCount)} left in stock` : ""}</p>
          )}
          {link.type === "SUBSCRIPTION" && (
            <p className="mt-2">Tk {link.amountTk} / {link.interval} · Cycle {link.cycleNumber + 1}{link.nextDueAt ? ` · Next due ${new Date(link.nextDueAt).toLocaleDateString()}` : ""}</p>
          )}
          {link.type === "DONATION" && (
            <p className="mt-2">Give any amount{link.minAmountTk ? ` (minimum Tk ${link.minAmountTk})` : ""}. Every taka is verified against the merchant&apos;s SMS.</p>
          )}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200">
            <span className="text-slate-500">Type</span><TypeBadge type={link.type} />
          </div>
          <div className="flex items-center justify-between mt-2">
            <span className="text-slate-500">Status</span><StatusPill status="active" />
          </div>
        </div>
      )}

      {/* Solid blue section bar */}
      <div className="bg-[#1D4ED8] text-white text-center text-sm font-bold tracking-wide rounded-lg py-2.5 mt-5">MOBILE BANKING</div>

      {/* Stage 0 — method tiles + Pay button */}
      {stage === 0 && (
        <div className="mt-4">
          <div className="grid grid-cols-3 gap-3">
            {methodList.map((m) => {
              const accepted = m.slug === link.methodSlug;
              return (
                <button
                  key={m.slug}
                  type="button"
                  disabled={!accepted}
                  onClick={() => setStage(1)}
                  title={accepted ? `${m.name} — accepted for this link` : `${m.name} is not accepted for this link`}
                  className={`relative h-[76px] rounded-xl border-2 flex flex-col items-center justify-center gap-1 px-1 transition-colors ${accepted ? "bg-white cursor-pointer" : "bg-slate-50 cursor-not-allowed opacity-60 grayscale"}`}
                  style={accepted ? { borderColor: m.colour } : { borderColor: "#E2E8F0" }}
                >
                  {accepted && <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full text-white flex items-center justify-center text-[11px] font-bold" style={{ background: m.colour }}>✓</span>}
                  <MethodLogo slug={m.slug} name={m.name} />
                  {!accepted && <span className="text-[10px] font-bold text-slate-400">Not accepted</span>}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-2 text-center">Only <b style={{ color: methodColour }}>{methodName}</b> is accepted for this payment link.</p>

          <div className="text-center mt-4">
            <p className="text-xs font-bold tracking-widest uppercase text-slate-400">Amount to pay</p>
            <p className="text-3xl font-bold tracking-tight mt-1">{total ? `Tk ${total}` : "You choose the amount"}{link.type === "SUBSCRIPTION" ? ` / ${link.interval}` : ""}</p>
            {title && <p className="text-sm text-slate-500 mt-1 truncate">{title}</p>}
          </div>

          <button
            type="button"
            disabled={!merchantPhone}
            onClick={() => setStage(1)}
            className="w-full mt-4 py-3.5 rounded-xl font-bold text-base bg-[#DBEAFE] text-[#1D4ED8] hover:bg-[#BFDBFE] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {total ? `Pay ${total} BDT` : "Continue to payment"}
          </button>
          {!merchantPhone && <p className="text-xs text-amber-700 text-center mt-2">The merchant has not set a payment number yet — ask {merchantName} to add it.</p>}
          {link.cancelUrl && <a href={link.cancelUrl} className="block text-center text-sm text-slate-500 underline mt-3">Cancel payment</a>}
        </div>
      )}

      {/* Steps 1–3 */}
      {stage >= 1 && (
        <div className="mt-4">
          <ol className="flex items-center gap-1 sm:gap-2">
            {steps.map((s, i) => {
              const n = i + 1;
              const done = stage > n;
              const current = stage === n;
              return (
                <li key={s} className="flex items-center flex-1 last:flex-none">
                  <div className="flex items-center gap-2">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${done ? "bg-emerald-600 text-white" : current ? "text-white" : "bg-slate-100 text-slate-500"}`} style={current ? { background: methodColour } : undefined}>
                      {done ? "✓" : n}
                    </span>
                    <span className={`text-xs sm:text-sm font-semibold whitespace-nowrap ${current ? "text-slate-900" : "text-slate-400"}`}>{s}</span>
                  </div>
                  {n < 3 && <span className={`flex-1 h-px mx-2 ${stage > n ? "bg-emerald-600" : "bg-slate-200"}`} />}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Step 1 — send money */}
      {stage === 1 && (
        <div className="mt-5">
          {/* Merchant number — the critical piece: payers must see where to send */}
          {merchantPhone ? (
            <div className="rounded-xl p-4" style={{ background: "#FDF2F7", border: `1px solid ${methodColour}33` }}>
              <p className="text-xs font-bold tracking-widest uppercase text-slate-500">Send to this {methodName} number</p>
              <div className="flex items-center justify-between gap-3 mt-1.5">
                <p className="font-mono font-bold text-2xl tracking-wide break-all">{merchantPhone}</p>
                <CopyButton text={merchantPhone} label="Copy number" />
              </div>
              <p className="text-xs text-slate-500 mt-1.5">Merchant: {merchantName} · Tap Copy, then paste it in your {methodName} app.</p>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4">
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
          <button type="button" disabled={!merchantPhone} onClick={() => setStage(2)} className="w-full mt-5 py-3 rounded-xl font-semibold text-white disabled:opacity-40" style={{ background: methodColour }}>
            I&apos;ve sent the money — continue →
          </button>
          {!merchantPhone && <p className="text-xs text-amber-700 text-center mt-2">Continue is disabled until the merchant adds their number.</p>}
          <button type="button" onClick={() => setStage(0)} className="w-full text-sm text-slate-500 underline mt-3">← Back to payment methods</button>
          {link.cancelUrl && <a href={link.cancelUrl} className="block text-center text-sm text-slate-500 underline mt-3">Cancel payment</a>}
        </div>
      )}

      {/* Step 2 — TrxID form (POST contract unchanged) */}
      {stage === 2 && (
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
          <button type="button" onClick={() => { setMsg(""); setStage(1); }} className="w-full text-sm text-slate-500 underline">← Back to payment instructions</button>
          {msg && <p className="text-sm p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">{msg}</p>}
          {link.cancelUrl && <a href={link.cancelUrl} className="block text-center text-sm text-slate-500 underline">Cancel payment</a>}
        </form>
      )}

      {/* Step 3 — verified */}
      {stage === 3 && paid && (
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
