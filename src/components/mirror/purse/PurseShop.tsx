"use client";

/* THE SHOP — one price list (founder, 2026-12-13): the Explorer memberships, sold as PayPal subscriptions (PaypalPlansPanel).
   The old one-time packs and passes are retired. A payment that was already approved but not yet confirmed can still be
   confirmed here: the capture credits once, never twice. Every price and credit count comes from the server. */

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { PaypalPlansPanel } from "../PaypalPlansPanel";
import { useMirror } from "@/lib/mirror-store";
import { PENDING_KEY } from "./PurseReturn";

export function PurseShop() {
  const t = useT();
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
      <PaypalPlansPanel signedIn />
      <p className="ps-fine">{t("Payments are handled by PayPal. Your credits arrive the moment PayPal confirms the payment.")}</p>
    </div>
  );
}
