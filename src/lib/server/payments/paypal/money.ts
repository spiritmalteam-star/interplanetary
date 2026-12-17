/* MONEY — integer minor units only. No float arithmetic ever touches an amount. */

const ZERO_DEC = new Set(["JPY", "KRW", "VND", "CLP", "ISK", "HUF", "TWD"]);
export const minorDigits = (currency: string) => (ZERO_DEC.has(currency.toUpperCase()) ? 0 : 2);

/** "12.34" -> 1234 exactly; refuses anything that is not a plain decimal of the currency's own precision */
export function parseMinor(value: string, currency: string): number | null {
  const d = minorDigits(currency);
  const m = /^(\d{1,12})(?:\.(\d+))?$/.exec(String(value).trim());
  if (!m) return null;
  const frac = m[2] ?? "";
  if (frac.length > d) return null;
  const minor = Number(m[1]) * 10 ** d + (d ? Number(frac.padEnd(d, "0")) : 0);
  return Number.isSafeInteger(minor) ? minor : null;
}

export function formatMinor(minor: number, currency: string): string {
  const d = minorDigits(currency);
  if (d === 0) return String(minor);
  const s = String(Math.abs(minor)).padStart(3, "0");
  return `${minor < 0 ? "-" : ""}${s.slice(0, -2)}.${s.slice(-2)}`;
}

/** the most that may still be refunded: original minus refunds made and refunds already in flight, never below zero */
export function maxRefundable(originalMinor: number, refundedMinor: number, pendingMinor: number): number {
  return Math.max(0, originalMinor - refundedMinor - pendingMinor);
}

/** credits to take back for a (cumulative) refund: proportional, rounded UP in the customer's disfavour only to the whole credit, capped at what was granted */
export function creditsOwedForRefund(grantedCredits: number, purchaseMinor: number, refundedCumulativeMinor: number): number {
  if (purchaseMinor <= 0 || grantedCredits <= 0 || refundedCumulativeMinor <= 0) return 0;
  const owed = Math.ceil((grantedCredits * Math.min(refundedCumulativeMinor, purchaseMinor)) / purchaseMinor);
  return Math.min(grantedCredits, owed);
}

/** money as people read it, the same way the app shows it: "€4.99" in English, "4,99 €" in Albanian */
export function displayMoney(minor: number, currency: string, lang: "en" | "sq" = "en"): string {
  const cur = currency.toUpperCase();
  try {
    return new Intl.NumberFormat(lang === "sq" ? "sq-AL" : "en-GB", { style: "currency", currency: cur }).format(minor / 10 ** minorDigits(cur));
  } catch {
    return `${formatMinor(minor, cur)} ${cur}`;
  }
}
