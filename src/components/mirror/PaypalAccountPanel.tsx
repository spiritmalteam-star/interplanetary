"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

/* THE PAYPAL LEDGER — the person's own PayPal purchases, refund requests and memberships, read from the server's own record.
   Nothing is invented: if there is nothing, nothing is shown. A refund is a REQUEST (the founder decides); a cancellation asks PayPal and
   only reports success when PayPal confirms. */

/* what a purchase's state means, in the buyer's words */
const STATUS: Record<string, string> = {
  captured: "Paid · credits added",
  approved: "Being confirmed",
  pending: "PayPal is reviewing · credits follow automatically",
  review: "Being checked · nothing is lost",
  failed: "Not completed · nothing charged",
  refunded: "Refunded",
  partially_refunded: "Partly refunded",
  reversed: "Reversed by PayPal",
  disputed: "Under dispute with PayPal",
};

interface Purchase { id: string; kind: string; sku: string; amountCents: number; currency: string; coinsCredited: number; status: string; createdAt: string }
interface Refund { id: string; ledgerId: string; amountMinor: number; currency: string; status: string; createdAt: string }
interface Sub { id: string; planKey: string; priceMinor: number; currency: string; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null }

const money = (minor: number, cur: string) => {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur }).format(minor / 100); } catch { return `${(minor / 100).toFixed(2)} ${cur}`; }
};
const when = (iso: string | null) => { if (!iso) return ""; try { return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); } catch { return ""; } };

export function PaypalAccountPanel() {
  const t = useT();
  const [data, setData] = useState<{ purchases: Purchase[]; refunds: Refund[]; subscriptions: Sub[] } | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /* what may be asked back for the purchase being looked at (the refund policy, read from the server) */
  const [quote, setQuote] = useState<{ ledgerId: string; ok: boolean; maxMinor: number; unusedCredits: number; feeMinor: number; windowEndsAt: string; currency: string; message: string | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/payments/paypal/history", { cache: "no-store" });
      if (!r.ok) return;
      setData((await r.json()) as { purchases: Purchase[]; refunds: Refund[]; subscriptions: Sub[] });
    } catch { /* the panel simply stays empty */ }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (!data || (data.purchases.length === 0 && data.subscriptions.length === 0 && data.refunds.length === 0)) return null;

  const refundFor = (id: string) => data.refunds.filter((r) => r.ledgerId === id);

  const sendRefund = async (ledgerId: string) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch("/api/payments/paypal/refund-request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ledgerId, amount: amount.trim() || undefined, reason: reason.trim() || undefined }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) { setNote({ ok: true, text: t("Your refund request was sent. The founder reviews it and you will see its status here.") }); setAsking(null); setReason(""); setAmount(""); await load(); }
      else setNote({ ok: false, text: j.error ?? t("The request could not be sent.") });
    } finally { setBusy(false); }
  };

  const openAsk = async (ledgerId: string) => {
    setAsking(ledgerId);
    setNote(null);
    setQuote(null);
    try {
      const r = await fetch(`/api/payments/paypal/refund-request?ledgerId=${encodeURIComponent(ledgerId)}`, { cache: "no-store" });
      const j = (await r.json().catch(() => ({}))) as { quote?: { ok: boolean; maxMinor: number; unusedCredits: number; feeMinor: number; windowEndsAt: string }; currency?: string; message?: string | null };
      if (j.quote) setQuote({ ledgerId, ...j.quote, currency: j.currency ?? "EUR", message: j.message ?? null });
    } catch { /* the request itself still checks */ }
  };

  const cancel = async (subscriptionId: string) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch("/api/payments/paypal/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscriptionId }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; accessUntil?: string | null };
      if (r.ok) { setNote({ ok: true, text: j.accessUntil ? t("Your membership will not renew. Access stays until {d}.", { d: when(j.accessUntil) }) : t("Your membership will not renew.") }); setConfirmCancel(null); await load(); }
      else setNote({ ok: false, text: j.error ?? t("The cancellation could not be confirmed.") });
    } finally { setBusy(false); }
  };

  return (
    <section className="mt-6 border-t hairline pt-4" data-testid="paypal-account-panel" aria-label={t("PayPal purchases and membership")}>
      <h3 className="text-[17px] font-semibold text-[var(--mg-ink)]">{t("PayPal purchases and membership")}</h3>

      {data.subscriptions.length > 0 && (
        <ul className="mt-3 space-y-2" data-testid="paypal-subscriptions">
          {data.subscriptions.map((s) => {
            const live = s.status !== "cancelled" && s.status !== "expired";
            return (
              <li key={s.id} className="rounded-2xl border hairline bg-[var(--glass-bg-soft)] p-3.5">
                <p className="text-[15px] font-medium text-[var(--mg-ink)]">{s.planKey} · {money(s.priceMinor, s.currency)}</p>
                <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{live ? (s.cancelAtPeriodEnd ? t("Ends {d}", { d: when(s.currentPeriodEnd) }) : t("Renews {d}", { d: when(s.currentPeriodEnd) })) : t("Ended")}</p>
                {live && !s.cancelAtPeriodEnd && (
                  confirmCancel === s.id ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => void cancel(s.id)} className="rm-pill" data-testid="paypal-cancel-confirm">{t("Yes, stop renewal")}</button>
                      <button type="button" onClick={() => setConfirmCancel(null)} className="rm-pill">{t("Keep my membership")}</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmCancel(s.id)} className="rm-pill mt-2" data-testid="paypal-cancel">{t("Cancel membership")}</button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}

      {data.purchases.length > 0 && (
        <ul className="mt-3 space-y-2" data-testid="paypal-purchases">
          {data.purchases.map((p) => {
            const rf = refundFor(p.id);
            const canAsk = (p.status === "captured" || p.status === "partially_refunded") && !rf.some((r) => r.status === "requested" || r.status === "approved" || r.status === "pending_provider");
            return (
              <li key={p.id} className="rounded-2xl border hairline bg-[var(--glass-bg-soft)] p-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-[15px] font-medium text-[var(--mg-ink)]">{p.kind === "membership" ? t("Membership") : t("Credits")} · {money(p.amountCents, p.currency)}</p>
                  <p className="text-[13px] text-[var(--mg-ink-faint)]">{when(p.createdAt)} · {t(STATUS[p.status] ?? p.status.replace(/_/g, " "))}</p>
                </div>
                <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{t("{n} credits", { n: p.coinsCredited.toLocaleString("en-US") })} · <span title={t("Quote this reference for any question about this payment")}>{t("Reference")} {p.id}</span></p>
                {["captured", "refunded", "partially_refunded", "disputed", "reversed"].includes(p.status) && (
                  <a className="mt-1 inline-block text-[13.5px] underline text-[var(--mg-ink-soft)]" href={`/api/payments/receipt/${encodeURIComponent(p.id)}`} target="_blank" rel="noopener" data-testid="paypal-receipt">{t("Receipt (PDF)")}</a>
                )}
                {rf.map((r) => (
                  <p key={r.id} className="mt-1 text-[13.5px] text-[var(--mg-ink-soft)]">{t("Refund")} {money(r.amountMinor, r.currency)} — {r.status.replace(/_/g, " ")}</p>
                ))}
                {canAsk && (asking === p.id ? (
                  quote?.ledgerId === p.id && !quote.ok ? (
                    <div className="mt-2 space-y-2" data-testid="paypal-refund-closed">
                      <p className="text-[13.5px] text-[var(--mg-ink-soft)]">{t(quote.message ?? "This purchase cannot be refunded.")}</p>
                      <button type="button" onClick={() => setAsking(null)} className="rm-pill">{t("Close")}</button>
                    </div>
                  ) : (
                  <div className="mt-2 space-y-2">
                    {quote?.ledgerId === p.id && (
                      <p className="text-[13.5px] text-[var(--mg-ink-soft)]" data-testid="paypal-refund-quote">
                        {t("You can ask back up to {max}: the value of your {n} unused credits from this purchase, minus PayPal's payment fee of {fee}, which PayPal does not return. Used credits are not refundable. You can ask until {d}.", { max: money(quote.maxMinor, quote.currency), n: quote.unusedCredits.toLocaleString("en-US"), fee: money(quote.feeMinor, quote.currency), d: when(quote.windowEndsAt) })}
                      </p>
                    )}
                    <label className="block text-[13.5px] text-[var(--mg-ink-soft)]">{t("Amount to refund (leave empty for all that is available)")}
                      <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 h-11 w-full rounded-xl border hairline bg-[var(--glass-bg)] px-3 text-[16px] text-[var(--mg-ink)]" />
                    </label>
                    <label className="block text-[13.5px] text-[var(--mg-ink-soft)]">{t("Reason (optional)")}
                      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="mt-1 h-11 w-full rounded-xl border hairline bg-[var(--glass-bg)] px-3 text-[16px] text-[var(--mg-ink)]" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => void sendRefund(p.id)} className="rm-pill" data-testid="paypal-refund-send">{t("Send request")}</button>
                      <button type="button" onClick={() => setAsking(null)} className="rm-pill">{t("Not now")}</button>
                    </div>
                  </div>
                  )
                ) : (
                  <button type="button" onClick={() => void openAsk(p.id)} className="rm-pill mt-2" data-testid="paypal-refund-ask">{t("Request a refund")}</button>
                ))}
              </li>
            );
          })}
        </ul>
      )}

      {note && (
        <p role="status" data-testid="paypal-note" className={`mt-3 text-[14px] ${note.ok ? "text-[#8fc9a8]" : "text-[#f2a1ad]"}`}>{note.text}</p>
      )}
      <p className="mt-3 text-[12.5px] text-[var(--mg-ink-faint)]">{t("Refunds: only unused credits, within 14 days of payment, minus PayPal's payment fee. Used credits and memberships already used are not refundable. Every request is reviewed; nothing is refunded until PayPal confirms it.")}</p>
    </section>
  );
}
