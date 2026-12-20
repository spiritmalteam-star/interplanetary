"use client";

/* CREDIT TOP-UPS (founder, 2026-12-14) — more usage on top of the plan the member already has. One-time PayPal payments
   (checkout → PayPal → /?purse=paypal → capture credits once). Prices and credits come from the server only. */

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

interface Pack { sku: string; price: string; currency: string; credits: number }

export function TopUpPanel({ member }: { member: boolean }) {
  const t = useT();
  const [data, setData] = useState<{ open: boolean; mode: string; packs: Pack[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  /* THE BUYER'S CONSENT (founder, 2026-12-17): credits are delivered at once; used credits are not refundable */
  const [consent, setConsent] = useState(false);
  const [needConsent, setNeedConsent] = useState(false);
  const consentRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/payments/topups", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (live && j) setData(j as { open: boolean; mode: string; packs: Pack[] });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  if (!data || data.packs.length === 0) return null;

  const buy = async (sku: string) => {
    /* no silent grey button: pressing a price without the consent points to the box */
    if (!consent) {
      setNeedConsent(true);
      consentRef.current?.focus();
      consentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setBusy(sku);
    setErr("");
    try {
      const r = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "paypal", kind: "coins", sku, consent }),
      });
      const j = (await r.json().catch(() => ({}))) as { redirectUrl?: string; error?: string };
      if (r.ok && j.redirectUrl) {
        window.location.assign(j.redirectUrl);
        return;
      }
      setErr(j.error ?? t("PayPal could not be opened."));
    } catch {
      setErr(t("PayPal could not be opened."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section id="purse-topup" className="mt-6 border-t hairline pt-4" data-testid="purse-topups" aria-label={t("Add credits")}>
      <h3 className="text-[15px] font-semibold">{t("Add credits")}</h3>
      <p className="mt-1 text-[12.5px] text-[var(--mg-ink-faint)]" role="note">
        {member
          ? t("A one-time payment adds credits to your purse. Your membership stays exactly as it is.")
          : t("A one-time payment adds credits to your purse, without a membership. The focused Mirrors open with a plan.")}
        {data.mode === "sandbox" && data.open ? ` ${t("Test mode: no real money moves.")}` : ""}
      </p>
      {/* the consent stands ABOVE the packs, where the eye already is before pressing a price (founder, 2026-12-18: below the
          buttons it went unseen, and the greyed-out prices looked like a broken payment) */}
      {data.open && (
        <label
          className={`mt-3 flex items-start gap-2 rounded-xl p-2 text-[13px] text-[var(--mg-ink-soft)] ${needConsent ? "ring-2 ring-[#f2b8a1]" : ""}`}
          data-testid="topup-consent"
        >
          <input
            ref={consentRef}
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              if (e.target.checked) setNeedConsent(false);
            }}
            className="mt-0.5 size-5 shrink-0"
          />
          <span>{t("I ask for my credits to be delivered immediately, and I understand that credits I use cannot be refunded. Unused credits can be refunded within 14 days, minus PayPal's payment fee.")}</span>
        </label>
      )}
      {data.open && (
        <p className="mt-1 px-2 text-[12px] text-[var(--mg-ink-soft)]" data-testid="topup-validity">
          {t("Bought credits stay valid for one year. Membership credits last while your membership is active.")}
        </p>
      )}
      {needConsent && (
        <p className="mt-1 text-[13px] text-[#f2b8a1]" role="alert" data-testid="topup-consent-needed">
          {t("Please tick the box to confirm immediate delivery and the refund terms.")}
        </p>
      )}
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {data.packs.map((p) => (
          <li key={p.sku} className="rounded-2xl border border-[var(--mg-edge-ink)] p-3" data-testid={`topup-${p.sku}`}>
            <div className="text-[18px] font-semibold tabular-nums">+{p.credits.toLocaleString("en-US")}</div>
            <div className="text-[12.5px] text-[var(--mg-ink-faint)]">{t("credits, once")}</div>
            <button
              type="button"
              className="rm-pill mt-2 w-full justify-center"
              disabled={!data.open || busy !== null}
              onClick={() => void buy(p.sku)}
              data-testid={`topup-${p.sku}-buy`}
            >
              {busy === p.sku ? t("Opening PayPal…") : data.open ? `${p.price} ${p.currency}` : t("Not open yet")}
            </button>
          </li>
        ))}
      </ul>
      {err && (
        <p className="mt-2 text-[13px] text-[#f2b8a1]" role="alert">
          {err}
        </p>
      )}
    </section>
  );
}
