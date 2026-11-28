"use client";
import { useState } from "react";

export const METHOD_COLOURS: Record<string, string> = {
  bkash: "#E2136E",
  nagad: "#F6921E",
  rocket: "#8C3494",
};

export function methodColour(slug: string) {
  return METHOD_COLOURS[(slug || "").toLowerCase()] || "#1E3A5F";
}

export function MethodBadge({ slug, name }: { slug: string; name?: string }) {
  const c = methodColour(slug);
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-white" style={{ background: c }}>
      <span className="w-2 h-2 rounded-full bg-white/90" />
      {name || slug}
    </span>
  );
}

const TYPE_LABELS: Record<string, string> = {
  ONE_TIME: "One-time",
  DONATION: "Donation",
  SUBSCRIPTION: "Subscription",
  INVOICE: "Invoice",
  PRODUCT: "Product",
  FLEXIBLE: "Flexible",
};

export function TypeBadge({ type }: { type: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
      {TYPE_LABELS[type] || type}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  paid: "bg-emerald-600 text-white",
  expired: "bg-slate-100 text-slate-600 border border-slate-200",
  overdue: "bg-red-50 text-red-700 border border-red-200",
  out_of_stock: "bg-amber-50 text-amber-700 border border-amber-200",
  cancelled: "bg-red-50 text-red-700 border border-red-200",
};

export function StatusPill({ status }: { status: string }) {
  const label = status === "out_of_stock" ? "Out of stock" : status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={`pill ${STATUS_STYLES[status] || "bg-slate-100 text-slate-700"}`}>{label}</span>;
}

export function MethodLogo({ slug, name }: { slug: string; name?: string }) {
  const s = (slug || "").toLowerCase();
  // Real brand files live in public/methods/ (verified with `file`).
  // Rocket has no verifiable logo file — styled wordmark instead. Never
  // render a broken image: unknown slugs fall back to a coloured wordmark.
  if (s === "bkash") return <img src="/methods/bkash.png" alt="bKash" className="h-9 w-auto max-w-[110px] object-contain" />;
  if (s === "nagad") return <img src="/methods/nagad.svg" alt="Nagad" className="h-9 w-auto max-w-[110px] object-contain" />;
  if (s === "rocket") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#8C3494]">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="currentColor" aria-hidden="true"><path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" /></svg>
        <span className="text-2xl font-black leading-none">রকেট</span>
      </span>
    );
  }
  return <span className="text-lg font-black leading-none" style={{ color: methodColour(slug) }}>{name || slug}</span>;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="shrink-0 bg-[#1E3A5F] text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-[#16304F]"
    >
      {copied ? "Copied ✓" : label}
    </button>
  );
}

export function MerchantAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const initial = (name || "P").trim().charAt(0).toUpperCase();
  return (
    <span
      className="rounded-full bg-[#1E3A5F] text-white flex items-center justify-center font-bold shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {initial}
    </span>
  );
}
