import { loadDb } from "@/lib/store";
import { derivedStatus } from "@/lib/links";
import PayForm from "./PayForm";
import { MethodBadge, StatusPill, TypeBadge, MerchantAvatar, methodColour } from "@/app/components";
export const dynamic = "force-dynamic";

function StateCard({ icon, title, body, tone }: { icon: string; title: string; body: React.ReactNode; tone: string }) {
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 text-center">
        <span className={`w-14 h-14 rounded-full ${tone} inline-flex items-center justify-center text-2xl font-bold`}>{icon}</span>
        <h1 className="text-2xl font-bold tracking-tight mt-4">{title}</h1>
        <div className="text-slate-600 text-sm mt-2 leading-relaxed">{body}</div>
        <a href="/" className="inline-block mt-6 text-[#E2136E] font-semibold text-sm underline">Back to PaySync home</a>
      </div>
    </div>
  );
}

export default async function PayPage({ params }: { params: { id: string } }) {
  const db = await loadDb();
  const link = db.paymentLinks.find((l) => l.id === params.id);
  if (!link) {
    return <StateCard icon="?" title="Link not found" tone="bg-slate-100 text-slate-600" body={<p>This payment link does not exist or was removed. Check the URL or ask the merchant for a fresh link.</p>} />;
  }
  const status = derivedStatus(link as any);
  const merchant = db.users.find((u) => u.id === link.userId);
  const method = db.paymentMethods.find((m) => m.slug === link.methodSlug);
  const merchantName = merchant?.name || "PaySync merchant";
  const merchantPhone = (merchant?.phone || merchant?.kyc?.phone || "").trim() || null;
  const methodName = method?.name || link.methodSlug;
  const methodColourValue = method?.colour || methodColour(link.methodSlug);
  const title = link.type === "PRODUCT" ? link.productName : link.title;
  const isFixed = link.type === "ONE_TIME" || link.type === "INVOICE" || link.type === "SUBSCRIPTION";
  const amountLabel = isFixed ? `Tk ${link.amountTk}` : link.type === "PRODUCT" ? `Tk ${link.amountTk} each` : "You choose the amount";

  if (status !== "active") {
    const states: Record<string, { icon: string; title: string; tone: string; body: React.ReactNode }> = {
      paid: { icon: "✓", title: "Already paid", tone: "bg-emerald-100 text-emerald-700", body: <p>This payment has already been verified.{link.paidTrxId ? <> Paid TrxID: <code className="font-mono font-bold text-slate-800">{link.paidTrxId}</code>.</> : ""} If this is a mistake, contact the merchant.</p> },
      expired: { icon: "◷", title: "This link has expired", tone: "bg-slate-100 text-slate-600", body: <p>This payment link is past its expiry date. Ask the merchant for a fresh link.</p> },
      overdue: { icon: "!", title: "This invoice is overdue", tone: "bg-red-100 text-red-700", body: <p>Invoice {link.invoiceNo || ""} is past its due date. Contact the merchant to arrange payment.</p> },
      out_of_stock: { icon: "✕", title: "Sold out", tone: "bg-amber-100 text-amber-700", body: <p>This product is out of stock. Contact the merchant for restock info.</p> },
      cancelled: { icon: "✕", title: "This link was cancelled", tone: "bg-red-100 text-red-700", body: <p>The merchant cancelled this payment link. Contact them if you were expecting to pay.</p> },
    };
    const s = states[status] || states.cancelled;
    return <StateCard icon={s.icon} title={s.title} tone={s.tone} body={s.body} />;
  }

  return (
    <div className="max-w-md mx-auto px-4 py-8 md:py-12">
      {/* Merchant header — Stripe/Razorpay style */}
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <MerchantAvatar name={merchantName} />
          <div className="min-w-0">
            <p className="font-bold leading-tight truncate">{merchantName}</p>
            <p className="text-xs text-slate-500">PaySync Secure Checkout · Secured by PaySync</p>
          </div>
          <span className="ml-auto"><MethodBadge slug={link.methodSlug} name={methodName} /></span>
        </div>
        <div className="border-t border-slate-100 mt-4 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-widest uppercase text-slate-400">Amount to pay</p>
              <p className="text-4xl font-bold tracking-tight mt-1">{amountLabel}</p>
              {link.type === "SUBSCRIPTION" && <p className="text-sm text-slate-500 mt-1">Tk {link.amountTk} / {link.interval} · Cycle {link.cycleNumber + 1}{link.nextDueAt ? ` · Next due ${new Date(link.nextDueAt).toLocaleDateString()}` : ""}</p>}
            </div>
            <TypeBadge type={link.type} />
          </div>
        </div>
        {/* Order summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-4">
          <p className="text-xs font-bold tracking-widest uppercase text-slate-400">Order summary</p>
          <p className="font-bold mt-1.5">{title}</p>
          {link.description && <p className="text-sm text-slate-600 mt-0.5">{link.description}</p>}
          {link.type === "INVOICE" && (
            <div className="text-sm mt-2 space-y-1">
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
            <p className="text-sm mt-2">Price: Tk {link.amountTk} each{link.stock !== null ? ` · ${Math.max(0, link.stock - link.soldCount)} left in stock` : ""}</p>
          )}
          {link.type === "DONATION" && (
            <p className="text-sm mt-2">Give any amount{link.minAmountTk ? ` (minimum Tk ${link.minAmountTk})` : ""}. Every taka is verified against the merchant&apos;s SMS.</p>
          )}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200">
            <span className="text-sm text-slate-500">Status</span>
            <StatusPill status={status} />
          </div>
        </div>
      </div>

      <div className="mt-4">
        <PayForm
          link={JSON.parse(JSON.stringify(link))}
          merchantName={merchantName}
          merchantPhone={merchantPhone}
          methodName={methodName}
          methodColour={methodColourValue}
        />
      </div>
      <p className="text-center text-xs text-slate-400 mt-4">Payments are verified against the merchant&apos;s synced SMS. Never share your PIN or OTP with anyone.</p>
    </div>
  );
}
