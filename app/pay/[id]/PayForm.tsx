"use client";
import { useState } from "react";
export default function PayForm({ link }: { link: any }) {
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [amountTk, setAmountTk] = useState("");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false);
  const [successUrl, setSuccessUrl] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setOk(false);
    const r = await fetch(`/api/pay/${link.id}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senderNumber, trxId, amountTk: amountTk || undefined, qty }) }).then((x) => x.json());
    if (r.matched) {
      setOk(true); setSuccessUrl(r.successUrl || null);
      setMsg(`Payment verified! TrxID ${r.trx_id} · Tk ${r.amount}`);
      if (r.successUrl) setTimeout(() => { window.location.href = `${r.successUrl}${r.successUrl.includes("?") ? "&" : "?"}status=success&payment_id=${link.id}&trx_id=${r.trx_id}&amount=${r.amount}`; }, 1500);
    } else {
      setMsg(r.message || r.error || "Not found yet — check the TrxID, or wait a moment for the phone to sync, then retry.");
    }
  }
  const showAmount = link.type === "DONATION" || link.type === "FLEXIBLE";
  const showQty = link.type === "PRODUCT";
  const total = link.type === "PRODUCT" ? (Number(link.amountTk) * qty).toFixed(2) : link.type === "ONE_TIME" || link.type === "INVOICE" || link.type === "SUBSCRIPTION" ? link.amountTk : null;
  return (
    <form onSubmit={submit} className="bg-white border rounded-xl p-5 space-y-3">
      {link.type === "DONATION" && link.suggestedAmounts?.length > 0 && (
        <div className="flex gap-2 flex-wrap">{link.suggestedAmounts.map((a: number) => (<button key={a} type="button" onClick={() => setAmountTk(String(a))} className="border px-3 py-1 rounded-lg text-sm">Tk {a}</button>))}</div>
      )}
      {showAmount && <label className="block text-sm font-semibold">Amount (Tk){link.minAmountTk ? ` — minimum Tk ${link.minAmountTk}` : ""}<input required value={amountTk} onChange={(e) => setAmountTk(e.target.value)} placeholder="e.g. 500" className="mt-1 w-full border rounded-lg px-3 py-2" /></label>}
      {showQty && <label className="block text-sm font-semibold">Quantity (1–{link.stock !== null ? Math.max(1, link.stock - link.soldCount) : 10})<input type="number" min={1} max={link.stock !== null ? Math.max(1, link.stock - link.soldCount) : 10} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>}
      {total && <p className="text-sm">Amount to pay: <b>Tk {total}</b>{link.type === "SUBSCRIPTION" ? ` / ${link.interval}` : ""}</p>}
      <p className="text-sm text-slate-600">1. Send the money to the merchant's {link.methodSlug} number from your {link.methodSlug} app. 2. Enter your sender number + TrxID below.</p>
      <input required placeholder="Your sender number (01XXXXXXXXX)" value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
      <input required placeholder="TrxID from the payment SMS" value={trxId} onChange={(e) => setTrxId(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
      <button className="w-full bg-[#E2136E] text-white py-2.5 rounded-lg font-semibold">Verify my payment</button>
      {msg && <p className={`text-sm p-3 rounded-lg ${ok ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>{msg}</p>}
      {ok && successUrl && <a href={successUrl} className="block text-center text-[#E2136E] font-semibold underline">Continue to merchant site →</a>}
      {link.cancelUrl && <a href={link.cancelUrl} className="block text-center text-sm text-slate-500 underline">Cancel</a>}
    </form>
  );
}
