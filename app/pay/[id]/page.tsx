import { loadDb } from "@/lib/store";
import { derivedStatus } from "@/lib/links";
import PayForm from "./PayForm";
import { methodColour } from "@/app/components";
export const dynamic = "force-dynamic";

// Subtle dot pattern (inline SVG, no gradients) on a very light blue-grey.
const PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26'%3E%3Cpath d='M13 3l2.5 2.5L13 8l-2.5-2.5z' fill='%23D8E4EF'/%3E%3C/svg%3E\")";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen py-8 md:py-12 px-3 sm:px-4" style={{ backgroundColor: "#EAF1F8", backgroundImage: PATTERN }}>
      <div className="max-w-lg mx-auto">
        <div className="bg-white rounded-2xl shadow-xl shadow-slate-300/60 overflow-hidden">{children}</div>
        <p className="text-center text-xs text-slate-400 mt-4">Payments are verified against the merchant&apos;s synced SMS. Never share your PIN or OTP with anyone.</p>
      </div>
    </div>
  );
}

function TopRow() {
  return (
    <div className="flex items-center justify-between px-5 pt-4">
      <a href="/" aria-label="PaySync home" className="text-slate-500 hover:text-slate-800 text-2xl leading-none">⌂</a>
      <div className="flex items-center gap-4">
        <button type="button" aria-label="Translate" title="Translate" className="text-slate-500 hover:text-slate-800 text-sm font-bold">অA</button>
        <a href="/" aria-label="Close" className="text-slate-500 hover:text-slate-800 text-xl leading-none">✕</a>
      </div>
    </div>
  );
}

function StateCard({ icon, title, body, tone }: { icon: string; title: string; body: React.ReactNode; tone: string }) {
  return (
    <Shell>
      <TopRow />
      <div className="p-8 text-center">
        <span className={`w-14 h-14 rounded-full ${tone} inline-flex items-center justify-center text-2xl font-bold`}>{icon}</span>
        <h1 className="text-2xl font-bold tracking-tight mt-4">{title}</h1>
        <div className="text-slate-600 text-sm mt-2 leading-relaxed">{body}</div>
        <a href="/" className="inline-block mt-6 text-[#E2136E] font-semibold text-sm underline">Back to PaySync home</a>
      </div>
    </Shell>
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
  const methods = db.paymentMethods.filter((m) => m.enabled).map((m) => ({ slug: m.slug, name: m.name, colour: m.colour }));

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
    <Shell>
      <TopRow />
      <PayForm
        link={JSON.parse(JSON.stringify(link))}
        merchantName={merchantName}
        merchantPhone={merchantPhone}
        methodName={methodName}
        methodColour={methodColourValue}
        methods={methods}
      />
    </Shell>
  );
}
