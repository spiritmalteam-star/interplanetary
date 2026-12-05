import { parseMinor } from "./money.ts";

/* THE TRUTH OF A CAPTURE — approval is not payment. A credit is granted only when PayPal's own record says: completed, the amount and currency we
   quoted, the merchant we expect, and the order we created for this owner. */

export interface OrderRecord {
  id?: string;
  status?: string;
  purchase_units?: {
    custom_id?: string;
    payee?: { merchant_id?: string };
    payments?: { captures?: { id?: string; status?: string; amount?: { value?: string; currency_code?: string } }[] };
  }[];
}
export interface Expectation { customId: string; amountMinor: number; currency: string; merchantId?: string }
export type Verdict = { ok: true; captureId: string } | { ok: false; reason: "not_completed" | "pending" | "no_capture" | "amount" | "currency" | "merchant" | "owner" };

export function verifyOrderCapture(order: OrderRecord, exp: Expectation): Verdict {
  const unit = order.purchase_units?.[0];
  if (!unit) return { ok: false, reason: "no_capture" };
  if (unit.custom_id !== exp.customId) return { ok: false, reason: "owner" };
  if (exp.merchantId && unit.payee?.merchant_id !== exp.merchantId) return { ok: false, reason: "merchant" };
  const cap = unit.payments?.captures?.[0];
  if (!cap?.id) return { ok: false, reason: "no_capture" };
  if (cap.status === "PENDING") return { ok: false, reason: "pending" };
  if (cap.status !== "COMPLETED" || order.status !== "COMPLETED") return { ok: false, reason: "not_completed" };
  if ((cap.amount?.currency_code ?? "").toUpperCase() !== exp.currency.toUpperCase()) return { ok: false, reason: "currency" };
  if (parseMinor(cap.amount?.value ?? "", exp.currency) !== exp.amountMinor) return { ok: false, reason: "amount" };
  return { ok: true, captureId: cap.id };
}
