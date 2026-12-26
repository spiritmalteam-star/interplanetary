import { NextRequest, NextResponse } from "next/server";
import { paypalConfigLive } from "@/lib/server/payments/paypal/connect";
import { PAYMENTS_PAUSED_CODE, PAYMENTS_PAUSED_MESSAGE, paymentsPaused } from "@/lib/server/exchange-config";
import { getSessionUser } from "@/lib/server/access";
import { isAdminEmail, isFounderSession } from "@/lib/server/admin";
import { membershipsOpen } from "@/lib/server/payments/paypal/config";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { paypalPlansPresent, prismaPlanStore } from "@/lib/server/payments/paypal/prisma-store";
import { provisionIfMissing, startSubscription } from "@/lib/server/payments/paypal/plans";
import { sandboxCheckoutAllowed, SANDBOX_CLOSED_MESSAGE } from "@/lib/server/payments/sandbox-gate";

/* POST { plan, consent } — begin a membership. Closed by the memberships switch; the member must see and accept the terms (amount, interval, credits,
   renewal, cancel anytime) — `consent: true` is that acceptance. Returns PayPal's approval address; credits arrive only after PayPal's own billing event. */
export const dynamic = "force-dynamic";
const MESSAGES = { consent: "Please accept the terms first.", not_sellable: "That membership is not open yet.", already_member: "You already have a membership.", provider_error: "PayPal did not open the approval; nothing was charged." } as const;

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (await paymentsPaused()) return NextResponse.json({ error: PAYMENTS_PAUSED_MESSAGE, code: PAYMENTS_PAUSED_CODE }, { status: 503 });
  const cfg = await paypalConfigLive();
  if (!sandboxCheckoutAllowed(cfg.mode, user)) {
    console.info("[paypal] sandbox door closed for an account that is not the founder or a named tester", { via: user.via ?? null, role: user.role ?? null });
    return NextResponse.json({ error: SANDBOX_CLOSED_MESSAGE, code: "sandbox_founder_only" }, { status: 403 });
  }
  if (!membershipsOpen(cfg) || !(await paypalPlansPresent())) {
    console.info("[paypal] memberships not open:", { missing: cfg.missing, enabled: cfg.membershipsEnabled });
    return NextResponse.json({ error: "Memberships are not open yet." }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { plan?: string; consent?: boolean } | null;
  if (!body || typeof body.plan !== "string") return NextResponse.json({ error: "Choose a membership." }, { status: 400 });
  const store = prismaPlanStore();
  const client = new PaypalClient(cfg);
  /* this world's PayPal plan is made on the first member's choice (creating a plan charges nothing) */
  if (body.consent === true) await provisionIfMissing(store, client, body.plan).catch(() => false);
  const r = await startSubscription(store, client, { userId: user.id, key: body.plan, origin: new URL(req.url).origin, consent: body.consent === true });
  /* the founder hears exactly what is missing (founder, 2026-12-16) */
  const founderNote =
    isFounderSession(user) || isAdminEmail(user.email)
      ? r.ok
        ? ""
        : r.reason === "not_sellable"
          ? " (Founder: approve this plan's version and press Provision with PayPal in the Control Center.)"
          : r.reason === "provider_error"
            ? " (Founder: PayPal refused the subscription — press Test credentials and Connect PayPal in the Control Center.)"
            : ""
      : "";
  if (!r.ok) console.info("[paypal] subscription not started:", r.reason);
  if (!r.ok) return NextResponse.json({ error: MESSAGES[r.reason] + founderNote }, { status: r.reason === "provider_error" ? 502 : r.reason === "already_member" ? 409 : 400 });
  return NextResponse.json({ ok: true, approvalUrl: r.approvalUrl });
}
