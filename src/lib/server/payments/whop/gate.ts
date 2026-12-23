import type { NextRequest } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/server/access";
import { sandboxCheckoutAllowed } from "@/lib/server/payments/sandbox-gate";
import { whopConfig, type WhopConfig } from "./config";
import { whopDoors } from "@/lib/server/whop/oauth";

/* who may open a Whop checkout right now: a signed-in account, the checkout door open (env + founder switch),
   and in the sandbox world on the live site only the founder or named testers (play money never buys real credits) */
export async function whopCheckoutGate(req: NextRequest): Promise<{ ok: true; user: SessionUser; c: WhopConfig } | { ok: false; status: number; error: string; code: string }> {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:") || user.id.startsWith("stateless:")) return { ok: false, status: 401, error: "Sign in first.", code: "sign_in" };
  const c = whopConfig();
  if (!(await whopDoors(c)).checkout) return { ok: false, status: 503, error: "Paying with Whop is not open yet.", code: "closed" };
  if (!sandboxCheckoutAllowed(c.environment === "production" ? "live" : "sandbox", user, { ...process.env, PAYPAL_SANDBOX_OPEN: process.env.WHOP_SANDBOX_OPEN, PAYPAL_SANDBOX_TESTERS: process.env.WHOP_SANDBOX_TESTERS })) {
    return { ok: false, status: 403, error: "Purchases open very soon — the founder is testing the payment door right now.", code: "sandbox_founder_only" };
  }
  return { ok: true, user, c };
}

/** does this account already hold a recurring membership (PayPal or Whop)? One at a time, across providers. */
export async function activeMembershipAnywhere(userId: string): Promise<"paypal" | "whop" | null> {
  const { db } = await import("@/lib/db");
  const D = db as unknown as Record<string, any>;
  const count = async (model: string, statuses: string[]) => {
    try { return Number((await D[model]?.count?.({ where: { userId, status: { in: statuses } } })) ?? 0); } catch { return 0; }
  };
  if ((await count("paypalSubscription", ["active", "past_due"])) > 0) return "paypal";
  if ((await count("whopMembership", ["active", "trialing", "past_due"])) > 0) return "whop"; // any world: never two recurring memberships at once
  return null;
}
