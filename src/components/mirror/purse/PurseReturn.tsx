"use client";

/* THE RETURN FROM PAYPAL — wherever the visitor lands after paying, this quiet hand finishes the purchase:
     /?purse=paypal&token=…        → capture the order (credits the purse once), refresh the balance, open the profile's Credits
     /?purse=cancelled             → nothing was charged; say so
     /?room=profile&membership=…   → a membership was approved or cancelled; its credits arrive with PayPal's billing event
   The marks leave the address afterwards, so a refresh never asks twice. Renders nothing. */

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { useProfileNav } from "@/lib/mirror/profile-nav";

/** a PayPal order whose confirmation did not finish — the shop offers to confirm it again */
export const PENDING_KEY = "purse:pending-paypal";
function keepPending(token: string) {
  try {
    sessionStorage.setItem(PENDING_KEY, token);
  } catch {
    /* quiet */
  }
}

export function PurseReturn() {
  const t = useT();
  const done = useRef(false);

  useEffect(() => {
    if (done.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const purse = params.get("purse");
    const membership = params.get("membership");
    const profile = params.get("profile");
    if (!purse && !membership && profile !== "credits") return;
    done.current = true;

    const clean = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("purse");
      url.searchParams.delete("token");
      url.searchParams.delete("PayerID");
      url.searchParams.delete("membership");
      url.searchParams.delete("subscription_id");
      url.searchParams.delete("ba_token");
      url.searchParams.delete("profile");
      window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
    };
    const openCredits = () => {
      useProfileNav.getState().ask("credits");
      useMirror.getState().openProfilePage();
    };

    if (!purse && !membership) {
      /* a receipt's link: straight to Credits */
      clean();
      openCredits();
      return;
    }
    if (purse === "cancelled" || membership === "cancelled") {
      toast.message(t("Payment cancelled — nothing was charged."));
      clean();
      return;
    }
    if (membership === "return") {
      toast.success(t("Welcome to the Mirror community. Your membership credits arrive as soon as PayPal confirms."));
      clean();
      openCredits();
      void useMirror.getState().refreshWallet();
      return;
    }
    const token = purse === "paypal" ? params.get("token") : null;
    if (!token) {
      clean();
      return;
    }
    const id = toast.loading(t("Confirming your payment with PayPal…"));
    void (async () => {
      try {
        const r = await fetch("/api/payments/capture", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ref: token, provider: "paypal" }),
        });
        const d = (await r.json().catch(() => null)) as { ok?: boolean; already?: boolean; coinsCredited?: number; error?: string; reason?: string } | null;
        if (d?.ok) {
          try {
            sessionStorage.removeItem(PENDING_KEY);
          } catch {
            /* quiet */
          }
          toast.success(
            d.already
              ? t("This payment was already added to your credits.")
              : t("Thank you — {n} credits were added to your purse.", { n: new Intl.NumberFormat().format(d.coinsCredited ?? 0) }),
            { id }
          );
          await useMirror.getState().refreshWallet();
        } else if (d?.reason === "pending_review" || d?.reason === "pending" || d?.reason === "closed") {
          /* nothing to retry by hand: PayPal's review finishes by itself, and an unpaid or closed order has nothing to add */
          toast.message(d.error ? t(d.error) : t("The payment could not be confirmed yet."), { id });
        } else {
          keepPending(token);
          toast.error(d?.error ?? t("The payment could not be confirmed yet. Nothing is lost — open your Credits to try again."), { id });
        }
      } catch {
        keepPending(token);
        toast.error(t("The payment could not be confirmed yet. Nothing is lost — open your Credits to try again."), { id });
      } finally {
        clean();
        openCredits();
      }
    })();
  }, [t]);

  return null;
}
