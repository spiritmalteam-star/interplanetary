/* THE ORB'S DOORS ON THE SERVER — which tier stands before the Mirror, and whether a scope may open.

   The tiers are the founder's (src/lib/orb/orb-profile.ts). They are ENFORCED only when ORB_TIERS=on in the environment, so the
   founder decides the moment (when memberships can really be bought). Until then every scope stays open, as today.
   The founder (signed in with Google) always has every door. Read-only: nothing here changes a wallet or a plan. */

import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { isFounderSession } from "@/lib/server/admin";
import { isCofounderSession } from "@/lib/server/cofounder";
import { getSessionUser, type SessionUser } from "@/lib/server/access";
import { getExchangeConfig } from "@/lib/server/exchange-config";
import { highestTier, orbTiersOn, scopeOpenFor, tierFromPlan, tierNeededFor, type MembershipTier } from "@/lib/orb/orb-profile";


export { orbTiersOn };

const isGuestUser = (user: SessionUser | null) => !user || user.email.startsWith("anon:") || user.id.startsWith("stateless:");

/** THE OPEN HOUSE (founder, 2026-12-26): while it is on, every category is open to every signed-in account and to nobody else */
export async function openHouse(): Promise<boolean> {
  return (await getExchangeConfig()).openToMembers;
}

/** the tier that decides the doors: the plan's own — or the highest for any signed-in account while the house is open */
export async function doorTierFor(user: SessionUser | null): Promise<MembershipTier> {
  if (!isGuestUser(user) && (await openHouse())) return "member_plus";
  return orbTierFor(user);
}

/** the Mirrors that answer a few questions a day outside the plan (founder, 2026-12-20) */
export const TRIAL_SCOPES: Record<string, number> = { healx: 3, manifest: 3 };

/** one of today's free answers in a trial scope — counted by account, or for a guest by passage and (looser) by network */
async function takeTrialAnswer(req: NextRequest, user: SessionUser | null, key: string, daily: number): Promise<boolean> {
  try {
    const { consume, giveBack, dayIn } = await import("@/lib/server/allowance");
    const { getExchangeConfig } = await import("@/lib/server/exchange-config");
    const conf = await getExchangeConfig().catch(() => null);
    const day = dayIn(conf?.resetTimeZone ?? "Europe/Tirane");
    const category = `trial:${key}`;
    const guest = !user || user.email.startsWith("anon:") || user.id.startsWith("stateless:");
    const subject = guest ? `tg:${user?.id ?? "none"}` : `t:${user.id}`;
    if (!(await consume(subject, category, day, daily))) return false;
    if (guest) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
      const { createHash } = await import("node:crypto");
      const net = `tn:${createHash("sha256").update(`${process.env.SESSION_SECRET || "reflectme-allowance"}|${ip}`).digest("base64url").slice(0, 24)}`;
      if (!(await consume(net, category, day, daily * 3))) {
        await giveBack(subject, category, day);
        return false;
      }
    }
    return true;
  } catch {
    return true; // the counters rest (the database is waking): the answer is let through rather than refusing everyone
  }
}

const D = db as unknown as Record<string, any>;

/** the visitor's tier: the highest of the wallet's plan, an active workspace plan and an active PayPal membership */
export async function orbTierFor(user: SessionUser | null): Promise<MembershipTier> {
  if (!user || user.email.startsWith("anon:") || user.id.startsWith("stateless:")) return "free";
  if (isFounderSession(user) || isCofounderSession(user)) return "member_plus";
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
    /* a Whop membership counts only once the founder opens it (WHOP_MEMBERSHIPS_ENABLED=true), and only while Whop says active/trialing */
    const whopWorldProd = (process.env.WHOP_ENVIRONMENT ?? "").trim().toLowerCase() === "production";
    /* the Whop sandbox never opens a door on the production deployment */
    if (process.env.WHOP_MEMBERSHIPS_ENABLED === "true" && D.whopMembership?.findFirst && (whopWorldProd || process.env.VERCEL_ENV !== "production")) {
      /* only memberships of THIS Whop world count: a sandbox purchase never opens a production door (and the reverse) */
      const world = whopWorldProd ? "production" : "sandbox";
      const whop = await D.whopMembership.findFirst({ where: { userId: user.id, environment: world, status: { in: ["active", "trialing"] } }, orderBy: { updatedAt: "desc" }, select: { planKey: true } }).catch(() => null);
      if (whop?.planKey) tiers.push(tierFromPlan(whop.planKey));
    }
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
export async function scopeGate(req: NextRequest, key: string, opts: { trial?: boolean } = {}): Promise<NextResponse | null> {
  return (await scopeAccess(req, key, opts)).denied;
}

/** the same door, also saying whether it opened by the daily taste (a trial) rather than by the plan */
export async function scopeAccess(req: NextRequest, key: string, opts: { trial?: boolean } = {}): Promise<{ denied: NextResponse | null; trial: boolean }> {
  const open = { denied: null, trial: false };
  const house = await openHouse();
  /* the free tries were already counted at the door (gateQuestion): this Mirror answers now */
  const { firstAnswerVisitor } = await import("@/lib/server/allowance");
  if (firstAnswerVisitor(req)) return { denied: null, trial: true };
  if (!house && !orbTiersOn()) return open; // switched off: every scope open
  const user = await getSessionUser(req).catch(() => null);
  if (house && isGuestUser(user)) {
    return { trial: false, denied: NextResponse.json({ error: "Sign in to open this Mirror — it is free.", code: "sign_in_required" }, { status: 401, headers: { "cache-control": "no-store" } }) };
  }
  const tier = await doorTierFor(user);
  if (scopeOpenFor(tier, key)) return open;
  /* THE DAILY TASTE (founder, 2026-12-20: "open HealX and Manifest, but limited — 3 answers a day each"): where the plan does not
     reach them, these two answer a few written questions a day; then they wait for tomorrow or a membership */
  const daily = TRIAL_SCOPES[key];
  if (daily && opts.trial) {
    const ok = await takeTrialAnswer(req, user, key, daily);
    if (ok) return { denied: null, trial: true };
    return { trial: false, denied: NextResponse.json(
      {
        error: `Today's ${daily} free answers here are used. They return tomorrow — or open this Mirror fully with a membership.`,
        code: "trial_spent",
        locked: true,
        need: tierNeededFor(key),
        tier,
      },
      { status: 429, headers: { "cache-control": "no-store" } }
    ) };
  }
  return { trial: false, denied: NextResponse.json(
    { error: "This scope opens with membership.", locked: true, need: tierNeededFor(key), tier },
    { status: 403, headers: { "cache-control": "no-store" } }
  ) };
}

/* THE BRANCHES ARE A MEMBERS' FEATURE (founder, 2026-12-14): growing branches from an answer needs an account (401
   sign_in_required for guests) and a membership plan (403 membership_required for a free account). The founder always has them.
   Unlike the scopes' doors this rule does not wait for ORB_TIERS: the founder asked for it now. */
export async function branchesGate(req: NextRequest): Promise<NextResponse | null> {
  const user = await getSessionUser(req).catch(() => null);
  const noStore = { "cache-control": "no-store" };
  if (!user || user.email.startsWith("anon:") || user.id.startsWith("stateless:"))
    return NextResponse.json({ error: "Sign in to grow branches from an answer.", code: "sign_in_required" }, { status: 401, headers: noStore });
  if (isFounderSession(user) || isCofounderSession(user)) return null;
  const tier = await doorTierFor(user);
  if (tier !== "free") return null;
  return NextResponse.json(
    { error: "Branches open with a membership plan.", code: "membership_required", need: "basic", tier },
    { status: 403, headers: noStore }
  );
}

/** may this visitor grow branches (for the board's lock; the routes decide again) */
export async function branchesOpenFor(user: SessionUser | null): Promise<boolean> {
  if (!user || user.email.startsWith("anon:") || user.id.startsWith("stateless:")) return false;
  if (isFounderSession(user) || isCofounderSession(user)) return true;
  return (await doorTierFor(user)) !== "free";
}
