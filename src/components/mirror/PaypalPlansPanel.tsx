"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

/* THE MEMBERSHIP SHELF — the plans PayPal could carry, read from the server's own offers. A plan that is only a proposal is shown as such and cannot be
   bought; an open plan shows its full terms (amount, interval, credits, renewal, cancel anytime) and needs the member's explicit consent before PayPal is
   opened. The card never sees payment details: the member approves inside PayPal. */

interface Offer { key: string; label: string; version: number; sellable: boolean; price: string; interval: string; creditsPerPeriod: number; renews: boolean; cancelAnytime: boolean }
interface Offers { mode: string; membershipsOpen: boolean; purchasesOpen: boolean; plans: Offer[] }

export function PaypalPlansPanel({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const [offers, setOffers] = useState<Offers | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/payments/paypal/offers", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j) setOffers(j as Offers); }).catch(() => {});
    return () => { live = false; };
  }, []);

  if (!offers) return null;

  const go = async (key: string) => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/payments/paypal/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: key, consent }) });
      const j = (await r.json().catch(() => ({}))) as { approvalUrl?: string; error?: string };
      if (r.ok && j.approvalUrl) { window.location.assign(j.approvalUrl); return; }
      setErr(j.error ? t(j.error) : t("PayPal could not be opened."));
    } catch {
      setErr(t("PayPal could not be opened."));
    } finally { setBusy(false); }
  };

  return (
    <section className="mt-6 border-t hairline pt-4" data-testid="profilepage-paypal-plans" aria-label={t("Memberships")}>
      <h3 className="text-[15px] font-semibold">{t("Memberships")}</h3>
      <p className="mt-1 text-[12.5px] text-[var(--mg-ink-faint)]" role="note">
        {offers.membershipsOpen
          ? t("Pay monthly with PayPal. You approve the terms inside PayPal and can cancel at any time.")
          : t("Memberships with PayPal are not open yet. The plans below are previews — nothing can be bought or charged.")}
        {offers.mode === "sandbox" && offers.membershipsOpen ? ` ${t("Test mode: no real money moves.")}` : ""}
      </p>
      <ul className="mt-3 grid gap-2">
        {offers.plans.map((p) => {
          const open = offers.membershipsOpen && p.sellable;
          return (
            <li key={p.key} className="rounded-2xl border border-[var(--mg-edge-ink)] p-3" data-testid={`paypal-plan-${p.key}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{p.label}</span>
                <span className="tabular-nums">{p.price} / {t(p.interval === "YEAR" ? "year" : "month")}</span>
              </div>
              <p className="text-[12.5px] text-[var(--mg-ink-faint)]">{t("{n} credits every month", { n: p.creditsPerPeriod.toLocaleString("en-US") })} · {t("renews until you cancel")}</p>
              {!open ? (
                <p className="mt-2 text-[12.5px] italic text-[var(--mg-ink-faint)]" data-testid={`paypal-plan-${p.key}-closed`}>{t("Not open yet")}</p>
              ) : pick === p.key ? (
                <div className="mt-2 grid gap-2">
                  <label className="flex items-start gap-2 text-[13px]">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5" />
                    <span>{t("I agree to pay {price} every {interval} until I cancel, and to receive {n} credits each period.", { price: p.price, interval: t(p.interval === "YEAR" ? "year" : "month"), n: p.creditsPerPeriod.toLocaleString("en-US") })} {t("I ask for my credits to be delivered immediately, and I understand that credits I use cannot be refunded. Unused credits can be refunded within 14 days, minus PayPal's payment fee.")} {t("Membership credits last while your membership is active and end when it ends.")}</span>
                  </label>
                  <button type="button" disabled={!consent || busy || !signedIn} onClick={() => void go(p.key)} className="rm-pill justify-center" data-testid={`paypal-plan-${p.key}-subscribe`}>{busy ? t("Opening PayPal…") : t("Continue to PayPal")}</button>
                  {/* the answer stands right under the button that was pressed (founder, 2026-12-16: it was hidden below the list) */}
                  {err && <p className="text-[13px] text-[#f2b8a1]" role="alert" data-testid={`paypal-plan-${p.key}-error`}>{err}</p>}
                </div>
              ) : (
                <button type="button" onClick={() => { setPick(p.key); setConsent(false); setErr(""); }} className="rm-pill mt-2" data-testid={`paypal-plan-${p.key}-choose`}>{signedIn ? t("Choose") : t("Sign in to choose")}</button>
              )}
            </li>
          );
        })}
      </ul>
      {err && !pick && <p className="mt-2 text-[13px] text-[#f2b8a1]" role="alert">{err}</p>}
    </section>
  );
}
