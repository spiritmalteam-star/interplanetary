import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { GATES, requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { LEGACY_SHOP_RETIRED, resolveSku } from "@/lib/server/payments/catalog";
import { resolveTopUp } from "@/lib/server/payments/topups";
import { PAYMENTS_PAUSED_CODE, PAYMENTS_PAUSED_MESSAGE, paymentsPaused } from "@/lib/server/exchange-config";
import { createCheckoutEntry } from "@/lib/server/payments/ledger";
import { paypalAllowance, cardAllowance, paymentsMode } from "@/lib/server/payments/mode";
import { sandboxCheckoutAllowed, SANDBOX_CLOSED_MESSAGE } from "@/lib/server/payments/sandbox-gate";

export const maxDuration = 30;

/* ------------------------------------------------------------------ */
/*  POST /api/payments/checkout                                         */
/*                                                                      */
/*  Body: { provider: "paypal" | "card", kind: "membership" | "coins",  */
/*          sku: "coins_1200" | "membership_SEEKER" | … }               */
/*                                                                      */
/*  Creates the unified ledger entry and the provider's own order —     */
/*  the answer is a redirect URL, never a promise of payment. The       */
/*  truth arrives only when the capture route reads the provider.       */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const gate = await rateLimitShared(`payments-checkout:${requestIp(req)}`, GATES.password);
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

    if (await paymentsPaused()) {
      return NextResponse.json({ error: PAYMENTS_PAUSED_MESSAGE, code: PAYMENTS_PAUSED_CODE }, { status: 503 });
    }
    if (!sandboxCheckoutAllowed(paymentsMode(), user)) {
      return NextResponse.json({ error: SANDBOX_CLOSED_MESSAGE, code: "sandbox_founder_only" }, { status: 403 });
    }
    const body = (await req.json().catch(() => null)) as {
      provider?: string;
      kind?: string;
      sku?: string;
      consent?: boolean;
    } | null;
    const provider = body?.provider === "paypal" ? "paypal" : body?.provider === "card" ? "card" : null;
    const kind = body?.kind === "membership" ? "membership" : body?.kind === "coins" ? "coins" : null;
    const sku = typeof body?.sku === "string" ? body.sku : null;
    if (!provider || !kind || !sku) {
      return NextResponse.json(
        { error: 'Say the provider, the kind and the sku — {"provider":"card","kind":"coins","sku":"coins_1200"}.' },
        { status: 400 }
      );
    }

    /* THE BUYER'S CONSENT (founder, 2026-12-17): immediate delivery, used credits not refundable — asked before money moves */
    if (provider === "paypal" && kind === "coins" && body?.consent !== true) {
      return NextResponse.json({ error: "Please tick the box to confirm immediate delivery and the refund terms.", code: "consent_required" }, { status: 400 });
    }

    /* honest gates: the founder's switch and the credentials must agree
       (payments/mode.ts) — an unavailable provider is named, never pretended */
    const allowance = provider === "paypal" ? paypalAllowance() : cardAllowance();
    if (!allowance.ok) {
      const off = allowance.reason === "mode_off";
      return NextResponse.json(
        {
          error: off
            ? "Checkout through the purse is not open yet — it awaits the founder's activation."
            : allowance.reason === "credential_mode_mismatch"
              ? "This provider's credentials do not match the payment mode — checkout stays closed."
              : "This provider is not yet configured.",
          code: off ? "payments_not_active" : "provider_not_configured",
        },
        { status: 503 }
      );
    }

    /* CREDIT TOP-UPS (founder, 2026-12-14): one-time credits on top of whatever membership the member has */
    const topUp = kind === "coins" ? await resolveTopUp(sku) : null;
    const resolved = topUp
      ? {
          kind: "coins" as const,
          amountCents: topUp.priceMinor,
          currency: topUp.currency.toLowerCase(),
          coinsCredited: topUp.credits,
          planId: null,
          label: `${topUp.credits.toLocaleString("en-US")} credits`,
        }
      : resolveSku(sku);
    if (!resolved) {
      return NextResponse.json(
        LEGACY_SHOP_RETIRED
          ? { error: "Credits now come with an Explorer membership. Choose a plan in your profile.", code: "shop_moved" }
          : { error: "That sku is not in the shop." },
        { status: LEGACY_SHOP_RETIRED ? 410 : 400 }
      );
    }

    const origin = req.nextUrl.origin;
    const intent = await createCheckoutEntry({
      visitorId: user.id,
      userId: user.id,
      provider,
      kind,
      sku,
      amountCents: resolved.amountCents,
      currency: resolved.currency,
      coinsCredited: resolved.coinsCredited,
      planId: resolved.planId,
      label: resolved.label,
      origin,
      consent: body?.consent === true ? { at: new Date().toISOString(), terms: "refund-policy-2026-12-17" } : null,
    });

    return NextResponse.json({
      provider,
      kind,
      sku,
      providerRef: intent.row.providerRef,
      redirectUrl: intent.redirectUrl,
    });
  } catch (err) {
    console.error("[payments/checkout] failed:", err);
    return NextResponse.json(
      { error: "The checkout could not be opened. Rest, then try again." },
      { status: 500 }
    );
  }
}
