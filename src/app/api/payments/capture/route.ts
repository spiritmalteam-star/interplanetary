import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { GATES, requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { captureEntry, markApproved } from "@/lib/server/payments/ledger";
import { paymentsMode } from "@/lib/server/payments/mode";

export const maxDuration = 30;

/* ------------------------------------------------------------------ */
/*  POST /api/payments/capture                                          */
/*                                                                      */
/*  Body: { ref: "<ledger id or provider ref>" }                        */
/*                                                                      */
/*  Asks the provider for the truth of the payment, credits the purse   */
/*  ONCE through the wallet's own idempotent grant, and marks the       */
/*  ledger captured. A second capture of the same ref answers           */
/*  { already: true } and touches nothing.                              */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const gate = await rateLimitShared(`payments-capture:${requestIp(req)}`, GATES.password);
    if (!gate.ok) {
      return NextResponse.json({ error: "One moment — the doors rest a little." }, { status: 429 });
    }

    const user = await getSessionUser(req);
    if (!user || user.email.startsWith("anon:")) {
      return NextResponse.json(
        { error: "Sign in first — a passage is needed before coins change hands." },
        { status: 401 }
      );
    }

    if (paymentsMode() === "off") {
      return NextResponse.json(
        { error: "Checkout through the purse is not open yet.", code: "payments_not_active" },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => null)) as { ref?: string; provider?: string } | null;
    const ref = typeof body?.ref === "string" ? body.ref : null;
    if (!ref) {
      return NextResponse.json({ error: "Name the payment to capture." }, { status: 400 });
    }

    /* PayPal's return carries an approved order — remember it before
       the capture, so an interrupted capture is never lost */
    if (body?.provider === "paypal") {
      await markApproved(ref);
    }

    const outcome = await captureEntry(ref, user.id);
    if (!outcome.ok) {
      if (outcome.reason === "unknown" || outcome.reason === "forbidden") {
        return NextResponse.json({ error: "That payment is not in the ledger." }, { status: 404 });
      }
      const words: Record<string, string> = {
        provider_error: "PayPal did not answer just now. Nothing was lost — try again in a moment.",
        pending: "This payment was not completed on PayPal, so nothing was charged.",
        pending_review: "PayPal is reviewing this payment. Your credits are added automatically as soon as it clears — you don't need to do anything.",
        mismatch: "This payment needs a quick check before credits are added. It is in your Purchases; we'll sort it out, and nothing is lost.",
        closed: "This payment was refunded or cancelled earlier, so no credits are added.",
      };
      return NextResponse.json(
        { ok: false, error: words[outcome.reason ?? "provider_error"] ?? words.provider_error, reason: outcome.reason },
        { status: 200 }
      );
    }

    return NextResponse.json({
      ok: true,
      already: outcome.already === true,
      coinsCredited: outcome.coinsCredited ?? 0,
      planId: outcome.planId ?? null,
      walletTotal: outcome.walletTotal ?? null,
      status: outcome.row?.status ?? "captured",
      purchaseId: outcome.row?.id ?? null,
      amountMinor: outcome.amountMinor ?? null,
      currency: outcome.currency ?? null,
    });
  } catch (err) {
    console.error("[payments/capture] failed:", err);
    return NextResponse.json(
      { error: "The capture could not be finished. Nothing is lost — try again." },
      { status: 500 }
    );
  }
}
