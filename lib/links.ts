// Payment-link types — expected-amount logic + status derivation.
// ONE_TIME / INVOICE / SUBSCRIPTION: fixed amount.
// DONATION / FLEXIBLE: amount entered by the payer on /pay/[id].
// PRODUCT: price x quantity selected by the payer.
// A TrxID match whose amount != expected amount is REJECTED (never marked paid).

import type { PaymentLink } from "./store";
import { amountToPaisa } from "./parse";

export function linkIsExpired(l: PaymentLink): boolean {
  return !!l.expiresAt && new Date(l.expiresAt).getTime() < Date.now();
}

export function derivedStatus(l: PaymentLink): PaymentLink["status"] {
  if (l.status === "cancelled") return "cancelled";
  if (l.type === "PRODUCT" && l.stock !== null && l.soldCount >= l.stock) return "out_of_stock";
  if (l.type === "ONE_TIME" && l.status === "paid") return "paid";
  if (l.type === "INVOICE") {
    if (l.status === "paid") return "paid";
    if (l.dueDate && new Date(l.dueDate).getTime() < Date.now()) return "overdue";
  }
  if (linkIsExpired(l)) return "expired";
  if (!l.enabled) return "cancelled";
  return "active";
}

/** Expected amount (paisa) for a verify attempt, or null when the payer supplies it. */
export function expectedPaisa(l: PaymentLink, opts: { amountTk?: string; qty?: number } = {}): number | null {
  switch (l.type) {
    case "ONE_TIME":
    case "INVOICE":
    case "SUBSCRIPTION":
      return l.amountPaisa;
    case "PRODUCT": {
      const qty = Math.max(1, Math.min(opts.qty || 1, l.stock !== null ? Math.max(1, l.stock - l.soldCount) : 99));
      return l.amountPaisa * qty;
    }
    case "DONATION":
    case "FLEXIBLE": {
      if (!opts.amountTk) return null;
      const p = amountToPaisa(opts.amountTk);
      if (!Number.isFinite(p) || p <= 0) return NaN;
      if (l.minAmountTk && p < amountToPaisa(l.minAmountTk)) return NaN;
      return p;
    }
  }
}

export function nextDueAt(interval: "weekly" | "monthly" | "yearly", from = new Date()): string {
  const d = new Date(from);
  if (interval === "weekly") d.setDate(d.getDate() + 7);
  else if (interval === "monthly") d.setMonth(d.getMonth() + 1);
  else d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
}

export function validateLinkInput(b: any): { error?: string; data?: Record<string, any> } {
  const type = ["ONE_TIME", "DONATION", "SUBSCRIPTION", "INVOICE", "PRODUCT", "FLEXIBLE"].includes(b.type) ? b.type : "ONE_TIME";
  const urlOk = (u: string | null | undefined) => !u || /^https?:\/\/.+/i.test(String(u));
  if (!urlOk(b.successUrl) || !urlOk(b.cancelUrl) || !urlOk(b.callbackUrl))
    return { error: "successUrl, cancelUrl and callbackUrl must be http(s) URLs." };
  if (b.expiresAt && isNaN(Date.parse(b.expiresAt))) return { error: "expiresAt is not a valid date." };
  const data: Record<string, any> = {
    type, title: String(b.title || b.productName || b.invoiceNo || "Payment").slice(0, 200),
    description: String(b.description || ""), methodSlug: String(b.methodSlug || "bkash"),
    successUrl: b.successUrl || null, cancelUrl: b.cancelUrl || null, callbackUrl: b.callbackUrl || null,
    expiresAt: b.expiresAt || null, maxPayments: b.maxPayments ? Number(b.maxPayments) : null,
    metadata: b.metadata && typeof b.metadata === "object" ? b.metadata : {},
    minAmountTk: null, suggestedAmounts: [], interval: null, cycleNumber: 0, nextDueAt: null, paymentsCount: 0,
    invoiceNo: null, customerName: null, customerEmail: null, customerPhone: null, dueDate: null, lineItems: [],
    productName: null, stock: null, soldCount: 0, enabled: b.enabled !== false,
  };
  const amt = (v: any) => { const p = amountToPaisa(String(v ?? "")); return Number.isFinite(p) && p > 0 ? p : null; };
  if (type === "ONE_TIME" || type === "SUBSCRIPTION" || type === "PRODUCT") {
    const p = amt(b.amount ?? b.price);
    if (p === null) return { error: "A valid amount/price is required for this link type." };
    data.amountPaisa = p; data.amountTk = (p / 100).toFixed(2);
  } else {
    // DONATION / FLEXIBLE / INVOICE: amount may be 0 at creation; invoice total comes from items.
    const p = amt(b.amount);
    data.amountPaisa = p ?? 0; data.amountTk = ((p ?? 0) / 100).toFixed(2);
  }
  if (type === "DONATION") {
    if (b.minAmount) { const p = amt(b.minAmount); if (p === null) return { error: "Invalid minAmount." }; data.minAmountTk = (p / 100).toFixed(2); }
    if (Array.isArray(b.suggestedAmounts)) data.suggestedAmounts = b.suggestedAmounts.map(Number).filter((n: number) => n > 0).slice(0, 6);
  }
  if (type === "SUBSCRIPTION") {
    if (!["weekly", "monthly", "yearly"].includes(b.interval)) return { error: "interval must be weekly, monthly or yearly." };
    data.interval = b.interval;
    data.nextDueAt = nextDueAt(b.interval);
  }
  if (type === "INVOICE") {
    data.invoiceNo = String(b.invoiceNo || `INV-${Date.now().toString().slice(-6)}`);
    data.customerName = b.customerName ? String(b.customerName) : null;
    data.customerEmail = b.customerEmail ? String(b.customerEmail) : null;
    data.customerPhone = b.customerPhone ? String(b.customerPhone) : null;
    if (b.dueDate) { if (isNaN(Date.parse(b.dueDate))) return { error: "Invalid dueDate." }; data.dueDate = b.dueDate; }
    if (Array.isArray(b.lineItems) && b.lineItems.length) {
      data.lineItems = b.lineItems.map((it: any) => ({ label: String(it.label || "Item"), amountTk: String(it.amountTk ?? it.amount ?? "0") }));
      const sum = data.lineItems.reduce((s: number, it: any) => s + (amt(it.amountTk) ?? 0), 0);
      if (sum <= 0) return { error: "Invoice line items must sum to a positive total." };
      if (b.amount && amt(b.amount) !== null && amt(b.amount) !== sum)
        return { error: "Invoice total must equal the sum of line items." };
      data.amountPaisa = sum; data.amountTk = (sum / 100).toFixed(2);
    } else if (data.amountPaisa <= 0) {
      return { error: "INVOICE needs either an amount or line items." };
    }
  }
  if (type === "PRODUCT") {
    data.productName = String(b.productName || b.title || "Product");
    if (b.stock !== undefined && b.stock !== null) {
      const s = Number(b.stock);
      if (!Number.isInteger(s) || s < 1) return { error: "stock must be a positive integer." };
      data.stock = s;
    }
  }
  return { data };
}
