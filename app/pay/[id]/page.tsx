import { loadDb } from "@/lib/store";
import { derivedStatus } from "@/lib/links";
import PayForm from "./PayForm";
export const dynamic = "force-dynamic";
export default async function PayPage({ params }: { params: { id: string } }) {
  const db = await loadDb();
  const link = db.paymentLinks.find((l) => l.id === params.id);
  if (!link) return <div className="max-w-md mx-auto px-4 py-16"><h1 className="text-2xl font-bold">Link not found</h1><p className="text-slate-600 mt-2">This payment link does not exist or was removed.</p></div>;
  const status = derivedStatus(link as any);
  const merchant = db.users.find((u) => u.id === link.userId);
  const method = db.paymentMethods.find((m) => m.slug === link.methodSlug);
  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="bg-white border rounded-xl p-5">
        <span className="bg-slate-100 px-2 py-1 rounded text-xs font-bold">{link.type}</span>
        <span className="ml-2 text-sm font-semibold">{status.toUpperCase()}</span>
        <h1 className="text-2xl font-bold mt-3">{link.type === "PRODUCT" ? link.productName : link.title}</h1>
        {link.description && <p className="text-slate-600 text-sm mt-1">{link.description}</p>}
        <p className="text-sm mt-2">Merchant: <b>{merchant?.name || "PaySync merchant"}</b> · Method: <b style={{ color: method?.colour }}>{method?.name || link.methodSlug}</b></p>
        {link.type === "SUBSCRIPTION" && <p className="text-sm mt-1">Tk {link.amountTk} / {link.interval} · Cycle {link.cycleNumber + 1} · Next due {link.nextDueAt ? new Date(link.nextDueAt).toLocaleDateString() : "-"}</p>}
        {link.type === "INVOICE" && <div className="text-sm mt-2 bg-slate-50 rounded-lg p-3"><p>Invoice: <b>{link.invoiceNo}</b></p>{link.customerName && <p>Customer: {link.customerName}</p>}{link.dueDate && <p>Due: {new Date(link.dueDate).toLocaleDateString()}</p>}{link.lineItems?.length > 0 && <ul className="list-disc ml-5 mt-1">{link.lineItems.map((it: any, i: number) => <li key={i}>{it.label} — Tk {it.amountTk}</li>)}</ul>}</div>}
        {link.type === "PRODUCT" && <p className="text-sm mt-1">Price: Tk {link.amountTk} each{link.stock !== null ? ` · ${Math.max(0, link.stock - link.soldCount)} left in stock` : ""}</p>}
        {link.type === "DONATION" && <p className="text-sm mt-1">Give any amount{link.minAmountTk ? ` (minimum Tk ${link.minAmountTk})` : ""}.</p>}
        <p className="text-3xl font-bold mt-4">{link.type === "DONATION" || link.type === "FLEXIBLE" ? "You choose the amount" : `Tk ${link.amountTk}`}</p>
      </div>
      <div className="mt-4">
        {status === "active" ? <PayForm link={JSON.parse(JSON.stringify(link))} /> : (
          <div className="bg-white border rounded-xl p-5 text-center">
            <p className="font-bold">This link is {status}.</p>
            {status === "paid" && <p className="text-sm text-slate-600 mt-1">This payment has already been verified. Paid TrxID: {link.paidTrxId}</p>}
            {status === "expired" && <p className="text-sm text-slate-600 mt-1">This link has expired.</p>}
            {status === "overdue" && <p className="text-sm text-slate-600 mt-1">This invoice is overdue. Contact the merchant.</p>}
            {status === "out_of_stock" && <p className="text-sm text-slate-600 mt-1">This product is sold out.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
