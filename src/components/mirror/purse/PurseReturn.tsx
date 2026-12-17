"use client";

/* THE RETURN FROM PAYPAL — wherever the visitor lands after paying, this quiet hand finishes the purchase:
     /?purse=paypal&token=…        → capture the order (credits the purse once), refresh the balance, open the profile's Credits
     /?purse=cancelled             → nothing was charged; say so
     /?room=profile&membership=…   → a membership was approved or cancelled; its credits arrive with PayPal's billing event
   The marks leave the address afterwards, so a refresh never asks twice. Renders nothing. */

import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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

/** what the confirmation screen shows after a payment went through */
interface Paid {
  purchaseId: string | null;
  amountMinor: number | null;
  currency: string | null;
  credits: number;
  balance: number | null;
  already: boolean;
}

function fmtMoney(minor: number | null, currency: string | null): string | null {
  if (minor === null || !currency) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

export function PurseReturn() {
  const t = useT();
  const done = useRef(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  const paidRef = useRef(false);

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
        const d = (await r.json().catch(() => null)) as {
          ok?: boolean;
          already?: boolean;
          coinsCredited?: number;
          walletTotal?: number | null;
          purchaseId?: string | null;
          amountMinor?: number | null;
          currency?: string | null;
          error?: string;
          reason?: string;
        } | null;
        if (d?.ok) {
          try {
            sessionStorage.removeItem(PENDING_KEY);
          } catch {
            /* quiet */
          }
          toast.dismiss(id);
          paidRef.current = true;
          /* the confirmation screen, like every paid app's: what was paid, what was added, the receipt */
          setPaid({
            purchaseId: d.purchaseId ?? null,
            amountMinor: d.amountMinor ?? null,
            currency: d.currency ?? null,
            credits: d.coinsCredited ?? 0,
            balance: typeof d.walletTotal === "number" ? d.walletTotal : null,
            already: d.already === true,
          });
          await useMirror.getState().refreshWallet();
          try {
            window.dispatchEvent(new Event("wallet:refresh"));
          } catch {
            /* quiet */
          }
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
        if (!paidRef.current) openCredits();
      }
    })();
  }, [t]);

  if (!paid) return null;
  const amount = fmtMoney(paid.amountMinor, paid.currency);
  const n = (x: number) => new Intl.NumberFormat().format(x);
  const finish = () => {
    setPaid(null);
    useProfileNav.getState().ask("credits");
    useMirror.getState().openProfilePage();
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) finish(); }}>
      <DialogContent className="dark z-[200] max-w-sm border-[var(--hairline)] bg-[var(--mg-bg,#0d0b16)] text-[var(--mg-ink,#efeaff)]" data-testid="purchase-done">
        <div className="flex flex-col items-center gap-2 text-center">
          <CheckCircle2 className="size-10 text-[var(--cy,#8fc9a8)]" aria-hidden="true" />
          <DialogTitle className="text-[19px] font-semibold">{paid.already ? t("Payment already added") : t("Payment successful")}</DialogTitle>
          <DialogDescription className="text-[14px] text-[var(--mg-ink-soft,#c9c2e0)]">
            {amount ? t("You paid {amount}. A receipt is on its way to your email.", { amount }) : t("A receipt is on its way to your email.")}
          </DialogDescription>
        </div>
        <dl className="space-y-1.5 rounded-2xl border hairline p-3 text-[14px]">
          <div className="flex justify-between gap-3"><dt className="text-[var(--mg-ink-faint,#9a93b3)]">{t("Credits added")}</dt><dd className="font-semibold tabular-nums">+{n(paid.credits)}</dd></div>
          {paid.balance !== null && <div className="flex justify-between gap-3"><dt className="text-[var(--mg-ink-faint,#9a93b3)]">{t("Balance now")}</dt><dd className="tabular-nums">{n(paid.balance)}</dd></div>}
          {paid.purchaseId && <div className="flex justify-between gap-3"><dt className="text-[var(--mg-ink-faint,#9a93b3)]">{t("Reference")}</dt><dd className="truncate text-[12px] tabular-nums">{paid.purchaseId}</dd></div>}
        </dl>
        <div className="flex flex-wrap justify-center gap-2">
          {paid.purchaseId && (
            <a className="rm-pill" href={`/api/payments/receipt/${encodeURIComponent(paid.purchaseId)}`} target="_blank" rel="noopener" data-testid="purchase-receipt">
              {t("View receipt")}
            </a>
          )}
          <button type="button" className="rm-pill" onClick={finish} data-testid="purchase-done-close">{t("Done")}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
