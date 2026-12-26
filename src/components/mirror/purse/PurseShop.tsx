"use client";

/* THE SHOP — one price list (founder, 2026-12-13): the Explorer memberships, sold as PayPal subscriptions (PaypalPlansPanel).
   The old one-time packs and passes are retired; CREDIT TOP-UPS (2026-12-14, TopUpPanel) add usage on top of any plan. A payment that was already approved but not yet confirmed can still be
   confirmed here: the capture credits once, never twice. Every price and credit count comes from the server. */

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { PaypalPlansPanel } from "../PaypalPlansPanel";
import { useMirror } from "@/lib/mirror-store";
import { PENDING_KEY } from "./PurseReturn";
import { TopUpPanel } from "./TopUpPanel";
import { useOrbDoors } from "@/lib/orb/orb-doors";
import { PAYMENTS_PAUSED, useHouse } from "@/lib/house-store";
import { useProfileNav } from "@/lib/mirror/profile-nav";

export function PurseShop() {
  const t = useT();
  /* members see the top-ups first (more usage, same plan); everyone else the plans first. A shop opened for top-ups
     (credits used up) puts them first too (founder, 2026-12-14). */
  const planTier = useMirror((s) => s.wallet?.planTier ?? "FREE");
  const askedTopUp = useProfileNav((s) => s.note === "topup");
  const doorsTier = useOrbDoors((s) => s.tier);
  const member = planTier !== "FREE" || (!!doorsTier && doorsTier !== "free");
  const topFirst = member || askedTopUp;
  useEffect(() => {
    if (!askedTopUp) return;
    const id = window.setTimeout(() => document.getElementById("purse-topup")?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    return () => window.clearTimeout(id);
  }, [askedTopUp]);
  const paused = useHouse((s) => s.paymentsPaused);
  useEffect(() => void useHouse.getState().load(true), []);
  const [busy, setBusy] = useState<string | null>(null);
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

  return (
    <div className="ps" data-testid="purse-shop">
      {pending && (
        <div className="ph-note">
          {t("A payment is waiting for confirmation.")}{" "}
          <button type="button" className="ph-mini" onClick={() => void confirmAgain()} disabled={busy !== null} data-testid="shop-confirm-pending">
            {t("Confirm it now")}
          </button>
        </div>
      )}
      {note && <p className="ph-note">{note}</p>}
      {paused ? (
        <p className="ph-note" role="status" data-testid="shop-paused">{t(PAYMENTS_PAUSED)}</p>
      ) : (
        <>
          {topFirst && <TopUpPanel member={member} />}
          <PaypalPlansPanel signedIn />
          {!topFirst && <TopUpPanel member={member} />}
          <p className="ps-fine">{t("Payments are handled by PayPal. Your credits arrive the moment PayPal confirms the payment.")}</p>
        </>
      )}
    </div>
  );
}
