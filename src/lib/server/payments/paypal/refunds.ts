import type { PaypalClient } from "./client.ts";
import { formatMinor, maxRefundable } from "./money.ts";

/* THE REFUND DESK — user request -> founder decision -> provider call -> recorded fact. No fabricated success: a refund is "completed" only when PayPal
   says so; an unclear answer stays "pending_provider" and is settled by reconciliation (the same idempotency key is reused, so a retry cannot refund twice). */

export type RefundStatus = "requested" | "approved" | "rejected" | "pending_provider" | "completed" | "failed";

export interface RefundRow { id: string; ledgerId: string; userId: string; captureId: string; amountMinor: number; currency: string; status: RefundStatus; idempotencyKey: string; reason: string | null }
export interface RefundStore {
  get(id: string): Promise<RefundRow | null>;
  update(id: string, patch: Partial<Pick<RefundRow, "status">> & { providerRefundId?: string; decidedBy?: string; note?: string }): Promise<void>;
  ledgerTotals(ledgerId: string): Promise<{ purchaseMinor: number; refundedMinor: number; pendingMinor: number }>;
}

export type DeskResult = { ok: true; status: RefundStatus } | { ok: false; reason: "not_found" | "bad_state" | "over_limit" | "provider_error" };

/** founder approval: reserve (mark pending_provider) FIRST, then call PayPal with the stored idempotency key */
export async function approveRefund(store: RefundStore, client: Pick<PaypalClient, "refundCapture"> & Partial<Pick<PaypalClient, "refundSale">>, id: string, actor: string): Promise<DeskResult> {
  const row = await store.get(id);
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status !== "requested" && row.status !== "pending_provider") return { ok: false, reason: "bad_state" };
  const t = await store.ledgerTotals(row.ledgerId);
  /* this request's own pending amount is not counted against itself */
  const pendingOthers = row.status === "pending_provider" ? t.pendingMinor - row.amountMinor : t.pendingMinor;
  if (row.amountMinor > maxRefundable(t.purchaseMinor, t.refundedMinor, pendingOthers)) return { ok: false, reason: "over_limit" };
  await store.update(id, { status: "pending_provider", decidedBy: actor });
  let res: { status: number; data: unknown };
  try {
    res = await client.refundCapture(row.captureId, formatMinor(row.amountMinor, row.currency), row.currency, "ReflectMe refund", row.idempotencyKey);
    /* a membership charge is not a v2 capture: PayPal answers 404 there, and the same charge is refunded as a sale (same idempotency key) */
    if (res.status === 404 && client.refundSale) res = await client.refundSale(row.captureId, formatMinor(row.amountMinor, row.currency), row.currency, row.idempotencyKey);
  } catch {
    return { ok: false, reason: "provider_error" }; // stays pending_provider; reconciliation settles it
  }
  const raw = (res.data ?? {}) as { id?: string; status?: string; state?: string };
  /* the sale API says state "completed"/"pending"; the capture API says status "COMPLETED"/"PENDING" */
  const d = { id: raw.id, status: raw.status ?? (raw.state ? raw.state.toUpperCase() : undefined) };
  if ((res.status === 200 || res.status === 201) && d.status === "COMPLETED" && d.id) {
    await store.update(id, { status: "completed", providerRefundId: d.id });
    return { ok: true, status: "completed" };
  }
  if ((res.status === 200 || res.status === 201) && d.status === "PENDING") return { ok: true, status: "pending_provider" };
  if (res.status >= 400 && res.status < 500) {
    await store.update(id, { status: "failed", note: `provider ${res.status}` });
    return { ok: false, reason: "provider_error" };
  }
  return { ok: false, reason: "provider_error" };
}

export async function rejectRefund(store: RefundStore, id: string, actor: string, note: string): Promise<DeskResult> {
  const row = await store.get(id);
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status !== "requested") return { ok: false, reason: "bad_state" };
  await store.update(id, { status: "rejected", decidedBy: actor, note: note.slice(0, 300) });
  return { ok: true, status: "rejected" };
}
