/* THE ORB'S DOORS ON THE SERVER — which tier stands before the Mirror, and whether a scope may open.

   The tiers are the founder's (src/lib/orb/orb-profile.ts). They are ENFORCED only when ORB_TIERS=on in the environment, so the
   founder decides the moment (when memberships can really be bought). Until then every scope stays open, as today.
   The founder (signed in with Google) always has every door. Read-only: nothing here changes a wallet or a plan. */

import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { isFounderSession } from "@/lib/server/admin";
import { getSessionUser, type SessionUser } from "@/lib/server/access";
import { highestTier, orbTiersOn, scopeOpenFor, tierFromPlan, tierNeededFor, type MembershipTier } from "@/lib/orb/orb-profile";


export { orbTiersOn };

const D = db as unknown as Record<string, any>;

/** the visitor's tier: the highest of the wallet's plan, an active workspace plan and an active PayPal membership */
export async function orbTierFor(user: SessionUser | null): Promise<MembershipTier> {
  if (!user || user.email.startsWith("anon:") || user.id.startsWith("stateless:")) return "free";
  if (isFounderSession(user)) return "member_plus";
  const tiers: MembershipTier[] = [];
  try {
    const [wallet, member, paypal] = await Promise.all([
      db.userWallet.findUnique({ where: { userId: user.id }, select: { planTier: true } }),
      db.workspaceMember.findFirst({ where: { userId: user.id, role: "owner" }, select: { workspaceId: true } }),
      D.paypalSubscription?.findFirst
        ? D.paypalSubscription.findFirst({ where: { userId: user.id, status: "active" }, orderBy: { updatedAt: "desc" }, select: { planKey: true } })
        : null,
    ]);
    if (wallet?.planTier) tiers.push(tierFromPlan(wallet.planTier));
    if (paypal?.planKey) tiers.push(tierFromPlan(paypal.planKey));
    if (member?.workspaceId) {
      const sub = await db.subscription.findFirst({
        where: { workspaceId: member.workspaceId, status: { in: ["active", "trialing", "past_due"] } },
        orderBy: { updatedAt: "desc" },
        select: { plan: true },
      });
      if (sub?.plan) tiers.push(tierFromPlan(sub.plan));
    }
  } catch (err) {
    /* a failed read never opens a door it should not, and never shuts the Mirror: the default Mirror needs no tier */
    console.error("[orb-tier]", err instanceof Error ? err.message.slice(0, 160) : "unknown");
  }
  return highestTier(tiers);
}

/** null when the scope may open; otherwise the answer to send (403, with the tier it needs) */
export async function scopeGate(req: NextRequest, key: string): Promise<NextResponse | null> {
  if (!orbTiersOn()) return null; // switched off: no extra read, every scope open
  const user = await getSessionUser(req).catch(() => null);
  const tier = await orbTierFor(user);
  if (scopeOpenFor(tier, key)) return null;
  return NextResponse.json(
    { error: "This scope opens with membership.", locked: true, need: tierNeededFor(key), tier },
    { status: 403, headers: { "cache-control": "no-store" } }
  );
}
