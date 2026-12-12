"use client";

/* THE SHOP — one place to buy, in the profile's Credits: Coins (one-time packs, PayPal checkout) and Membership (monthly).
   Two engines stand behind it and the visitor never needs to know:
     - coins and one-time passes: /api/payments/catalog → /api/payments/checkout → PayPal → back to /?purse=paypal → /api/payments/capture
       (the capture credits the purse once; PurseReturn finishes it wherever the visitor lands)
     - monthly memberships: the PayPal subscription engine (PaypalPlansPanel), when the founder has opened it; until then the
       one-time monthly passes from the catalog stand in its place.
   Every price, amount and credit count comes from the server; nothing is computed here. */

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n";
import { PaypalPlansPanel } from "../PaypalPlansPanel";
import { useMirror } from "@/lib/mirror-store";
import { PENDING_KEY } from "./PurseReturn";
import { useProfileNav } from "@/lib/mirror/profile-nav";

interface Catalog {
  memberships: { sku: string; label: string; priceCents: number; currency: string; monthlyCredits: number; note?: string }[];
  coins: { sku: string; label: string; coins: number; priceCents: number; currency: string; note?: string }[];
}

interface Offers {
  membershipsOpen: boolean;
}

const money = (cents: number, currency: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
};

export function PurseShop() {
  const t = useT();
  /* the Orb sends a visitor here with the note "membership" when they touch a locked scope */
  const [tab, setTab] = useState<"coins" | "membership">(() => (useProfileNav.getState().note === "membership" ? "membership" : "coins"));
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [paypalOn, setPaypalOn] = useState<boolean | null>(null);
  const [subsOpen, setSubsOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    try {
      setPending(sessionStorage.getItem(PENDING_KEY));
    } catch {
      /* quiet */
    }
  }, []);

  /* a payment whose confirmation was interrupted: ask PayPal again (the capture credits once, never twice) */
  const confirmAgain = useCallback(async () => {
    if (!pending) return;
    setBusy("pending");
    try {
      const r = await fetch("/api/payments/capture", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: pending, provider: "paypal" }) });
      const d = (await r.json().catch(() => null)) as { ok?: boolean; coinsCredited?: number; error?: string } | null;
      if (d?.ok) {
        sessionStorage.removeItem(PENDING_KEY);
        setPending(null);
        setNote(t("Confirmed — your credits are in your purse."));
        void useMirror.getState().refreshWallet();
      } else setNote(d?.error ?? t("PayPal has not confirmed it yet. Try again in a minute."));
    } catch {
      setNote(t("PayPal has not confirmed it yet. Try again in a minute."));
    } finally {
      setBusy(null);
    }
  }, [pending, t]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch("/api/payments/catalog", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/payments/config", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/payments/paypal/offers", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([c, cfg, offers]: [Catalog | null, { paypal?: boolean } | null, Offers | null]) => {
        if (!alive) return;
        setCatalog(c);
        setPaypalOn(Boolean(cfg?.paypal));
        setSubsOpen(Boolean(offers?.membershipsOpen));
      })
      .catch(() => alive && setPaypalOn(false));
    return () => {
      alive = false;
    };
  }, []);

  const buy = useCallback(async (kind: "coins" | "membership", sku: string) => {
    setBusy(sku);
    setError(null);
    try {
      const r = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: "paypal", kind, sku }),
      });
      const d = (await r.json().catch(() => null)) as { redirectUrl?: string; error?: string } | null;
      if (r.ok && d?.redirectUrl) {
        window.location.href = d.redirectUrl;
        return;
      }
      setError(d?.error ?? t("PayPal could not be opened. Please try again in a moment."));
    } catch {
      setError(t("PayPal could not be opened. Please try again in a moment."));
    } finally {
      setBusy(null);
    }
  }, [t]);

  return (
    <div className="ps" data-testid="purse-shop">
      <div className="ph-seg" role="tablist" aria-label={t("Shop")}>
        <button type="button" role="tab" aria-selected={tab === "coins"} className="ph-seg__btn ps-tab" onClick={() => setTab("coins")} data-testid="shop-tab-coins">
          {t("Coins")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "membership"} className="ph-seg__btn ps-tab" onClick={() => setTab("membership")} data-testid="shop-tab-membership">
          {t("Membership")}
        </button>
      </div>

      {pending && (
        <div className="ph-note">
          {t("A payment is waiting for confirmation.")}{" "}
          <button type="button" className="ph-mini" onClick={() => void confirmAgain()} disabled={busy !== null} data-testid="shop-confirm-pending">
            {t("Confirm it now")}
          </button>
        </div>
      )}
      {note && <p className="ph-note">{note}</p>}
      {paypalOn === false && <p className="ph-note">{t("Purchases are not open yet. They will appear here the moment PayPal is switched on.")}</p>}
      {error && (
        <p className="ph-note" role="alert">
          {error}
        </p>
      )}

      {tab === "coins" &&
        (catalog === null ? (
          <p className="ph-muted">
            <LoaderCircle className="inline h-4 w-4 animate-spin" aria-hidden="true" /> {t("Opening the shop…")}
          </p>
        ) : (
          <ul className="ps-grid">
            {catalog.coins.map((c, i) => (
              <li key={c.sku} className="ps-card" data-best={i === 1 || undefined}>
                {i === 1 && <span className="ps-badge">{t("Most chosen")}</span>}
                <span className="ps-card__coins">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {new Intl.NumberFormat().format(c.coins)}
                </span>
                <span className="ps-card__label">{t("credits")}</span>
                <span className="ps-card__price">{money(c.priceCents, c.currency)}</span>
                <button type="button" className="ph-btn ph-btn--glow ps-buy" disabled={!paypalOn || busy !== null} onClick={() => void buy("coins", c.sku)} data-testid={`shop-buy-${c.sku}`}>
                  {busy === c.sku ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {t("Buy with PayPal")}
                </button>
              </li>
            ))}
          </ul>
        ))}

      {tab === "membership" &&
        (subsOpen ? (
          <PaypalPlansPanel signedIn />
        ) : catalog === null ? (
          <p className="ph-muted">{t("Opening the shop…")}</p>
        ) : (
          <ul className="ps-grid">
            {catalog.memberships.map((m) => (
              <li key={m.sku} className="ps-card">
                <span className="ps-card__name">{t(m.label)}</span>
                <span className="ps-card__price">
                  {money(m.priceCents, m.currency)} <small>/ {t("month")}</small>
                </span>
                <span className="ps-card__label">
                  {new Intl.NumberFormat().format(m.monthlyCredits)} {t("credits each month")}
                </span>
                {m.note && <span className="ps-card__note">{t(m.note)}</span>}
                <button type="button" className="ph-btn ph-btn--glow ps-buy" disabled={!paypalOn || busy !== null} onClick={() => void buy("membership", m.sku)} data-testid={`shop-buy-${m.sku}`}>
                  {busy === m.sku ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {t("Join with PayPal")}
                </button>
              </li>
            ))}
          </ul>
        ))}
      <p className="ps-fine">{t("Payments are handled by PayPal. Your credits arrive the moment PayPal confirms the payment.")}</p>
    </div>
  );
}
