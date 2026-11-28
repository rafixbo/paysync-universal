// SMS parsing — dynamic, driven by messageFormats in the store.
// No hardcoded bKash-only parser: every format is data (regex + hints).
// Fixes vs original bKash-Sync: server re-parses rawSms and rejects
// client-parsed values that disagree with the server parse.

export type ParsedSms = {
  amountTk: string;
  amountPaisa: number;
  senderNumber: string;
  trxId: string;
  balance: string | null;
  methodSlug: string;
  formatId: string;
  formatName: string;
};

export type FormatLike = {
  id: string;
  methodSlug: string;
  name: string;
  senderContains: string;
  bodyContains: string;
  regex: string;
  priority: number;
  enabled: boolean;
};

export function amountToPaisa(amount: string): number {
  const n = parseFloat(String(amount).replace(/,/g, "").trim());
  if (!Number.isFinite(n)) return NaN;
  return Math.round(n * 100);
}

export function amountToTk(paisa: number): string {
  return (paisa / 100).toFixed(2);
}

export function parseSms(
  sms: string,
  sender: string | null,
  formats: FormatLike[],
  methodSlug?: string | null
): { parsed: ParsedSms | null; error: string | null; tried: number } {
  const enabled = formats
    .filter((f) => f.enabled && (!methodSlug || f.methodSlug === methodSlug))
    .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
  let tried = 0;
  for (const f of enabled) {
    tried++;
    if (f.senderContains && sender && !sender.toLowerCase().includes(f.senderContains.toLowerCase())) continue;
    if (f.bodyContains && !sms.includes(f.bodyContains)) continue;
    let re: RegExp;
    try {
      re = new RegExp(f.regex);
    } catch {
      continue;
    }
    const m = sms.match(re);
    if (!m || !m.groups) continue;
    const g = m.groups as Record<string, string | undefined>;
    if (!g.amount || !g.sender || !g.trxId) continue;
    const paisa = amountToPaisa(g.amount);
    if (!Number.isFinite(paisa) || paisa <= 0) continue;
    return {
      parsed: {
        amountTk: (paisa / 100).toFixed(2),
        amountPaisa: paisa,
        senderNumber: g.sender.trim(),
        trxId: g.trxId.trim(),
        balance: g.balance ? (amountToPaisa(g.balance) / 100).toFixed(2) : null,
        methodSlug: f.methodSlug,
        formatId: f.id,
        formatName: f.name,
      },
      error: null,
      tried,
    };
  }
  return {
    parsed: null,
    error:
      tried === 0
        ? "No enabled message format matches this method. Ask an admin to add a format, or check the SMS text."
        : "No enabled format matched this SMS. Check sender/body hints, or add/edit a format in Admin.",
    tried,
  };
}
