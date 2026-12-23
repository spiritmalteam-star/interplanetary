import { db } from "@/lib/db";
import { whopConfig, WHOP_PLANS } from "@/lib/server/payments/whop/config";
import { sandboxBlocked } from "@/lib/server/payments/whop/engine";
import { whopDoors } from "@/lib/server/whop/oauth";
import { orbTiersOn, scopeOpenFor, tierFromPlan, tierNeededFor, type MembershipTier } from "@/lib/orb/orb-profile";
import { MINI_MIRRORS } from "@/lib/mirror/mini-mirrors";
import { verifyWhopUserToken, WHOP_USER_TOKEN_HEADER, type UserTokenVerdict } from "./app-core";

/* What the ReflectMe app inside Whop shows a viewer — read from OUR records, for the Whop user the verified token names.
   Credits, renewal and categories are this account's own; nothing is taken from the browser. */

const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** the verified viewer of this request (null when the request did not come through Whop's app frame) */
export function whopViewer(headers: { get(name: string): string | null }): UserTokenVerdict {
  const c = whopConfig();
  return verifyWhopUserToken(headers.get(WHOP_USER_TOKEN_HEADER), { appId: c.appId, jwk: process.env.WHOP_USER_TOKEN_JWK });
}

export interface AppStatus {
  linked: boolean;
  membership: null | { membershipId: string; label: string; planKey: string; status: string; active: boolean; cancelAtPeriodEnd: boolean; periodEnd: string | null; priceMinor: number | null; currency: string; creditsPerPeriod: number | null; periodDays: number; claimed: boolean };
  credits: null | { available: number; fromMembership: number | null };
  tier: MembershipTier;
  categories: { key: string; name: string; line: string; accent: string; open: boolean; needs: MembershipTier | null }[];
  plans: { key: string; label: string; priceMinor: number; currency: string; creditsPerPeriod: number; periodDays: number }[];
  doors: { signIn: boolean; checkout: boolean };
  environment: string;
  sandboxHold: boolean;
}

export async function appStatus(whopUserId: string): Promise<AppStatus> {
  const c = whopConfig();
  const doors = await whopDoors(c);
  const ident = await D.externalIdentity?.findUnique?.({ where: { provider_subject: { provider: "whop", subject: whopUserId } } }).catch(() => null);
  const userId: string | null = ident?.userId ?? null;
  const owners = [{ whopUserId }, ...(userId ? [{ userId }] : [])];
  const rows: any[] = (await D.whopMembership?.findMany?.({ where: { OR: owners, environment: c.environment }, orderBy: { updatedAt: "desc" }, take: 5 }).catch(() => [])) ?? []; // eslint-disable-line @typescript-eslint/no-explicit-any
  const m = rows.find((r) => r.status === "active" || r.status === "trialing") ?? rows[0] ?? null;
  const plan = m ? WHOP_PLANS.find((p) => p.key === m.planKey && p.version === m.planVersion) : null;
  const blocked = sandboxBlocked(c.environment, process.env.VERCEL_ENV);
  const active = !!m && (m.status === "active" || m.status === "trialing");
  const tier: MembershipTier = active && doors.memberships && !blocked ? tierFromPlan(m.planKey) : "free";
  let credits: AppStatus["credits"] = null;
  if (userId) {
    const w = await db.userWallet.findUnique({ where: { userId }, select: { freeCreditsRemaining: true, paidCreditsRemaining: true } }).catch(() => null);
    const lots: { remaining: number }[] = (await D.creditLot?.findMany?.({ where: { userId, kind: "plan", expiredAt: null }, select: { remaining: true } }).catch(() => [])) ?? [];
    credits = { available: Math.max(0, (w?.freeCreditsRemaining ?? 0) + (w?.paidCreditsRemaining ?? 0)), fromMembership: lots.length ? lots.reduce((a, l) => a + Math.max(0, l.remaining), 0) : null };
  }
  const enforced = orbTiersOn();
  return {
    linked: !!userId,
    membership: m
      ? { membershipId: m.membershipId, label: plan?.label ?? m.planKey, planKey: m.planKey, status: m.status, active, cancelAtPeriodEnd: m.cancelAtPeriodEnd, periodEnd: m.periodEnd ? new Date(m.periodEnd).toISOString() : null, priceMinor: plan?.priceMinor ?? null, currency: plan?.currency ?? "EUR", creditsPerPeriod: plan?.creditsPerPeriod ?? null, periodDays: plan?.periodDays ?? 30, claimed: !!m.userId }
      : null,
    credits,
    tier,
    categories: MINI_MIRRORS.map((k) => {
      const needs = tierNeededFor(k.key);
      return { key: k.key, name: k.name, line: k.line, accent: k.accent, open: !enforced || needs === null || scopeOpenFor(tier, k.key), needs };
    }),
    plans: WHOP_PLANS.map((p) => ({ key: p.key, label: p.label, priceMinor: p.priceMinor, currency: p.currency, creditsPerPeriod: p.creditsPerPeriod, periodDays: p.periodDays })),
    doors: { signIn: doors.auth, checkout: doors.checkout },
    environment: c.environment,
    sandboxHold: blocked,
  };
}

/** the membership this viewer may manage: it must be theirs (their Whop id, or their linked ReflectMe account) */
export async function viewerMembership(whopUserId: string, membershipId: string) {
  if (!/^mem_/.test(membershipId)) return null;
  const m = await D.whopMembership?.findUnique?.({ where: { membershipId } }).catch(() => null);
  if (!m) return null;
  if (m.whopUserId === whopUserId) return m;
  const ident = await D.externalIdentity?.findUnique?.({ where: { provider_subject: { provider: "whop", subject: whopUserId } } }).catch(() => null);
  return ident?.userId && m.userId === ident.userId ? m : null;
}

/** the Discover view (public, no viewer): the entrance, the plans and the categories — the same facts any visitor of reflectme.space sees */
export async function publicAppView(): Promise<AppStatus> {
  const c = whopConfig();
  const doors = await whopDoors(c);
  const enforced = orbTiersOn();
  return {
    linked: false,
    membership: null,
    credits: null,
    tier: "free",
    categories: MINI_MIRRORS.map((k) => {
      const needs = tierNeededFor(k.key);
      return { key: k.key, name: k.name, line: k.line, accent: k.accent, open: !enforced || needs === null || scopeOpenFor("free", k.key), needs };
    }),
    plans: WHOP_PLANS.map((p) => ({ key: p.key, label: p.label, priceMinor: p.priceMinor, currency: p.currency, creditsPerPeriod: p.creditsPerPeriod, periodDays: p.periodDays })),
    doors: { signIn: doors.auth, checkout: doors.checkout },
    environment: c.environment,
    sandboxHold: sandboxBlocked(c.environment, process.env.VERCEL_ENV),
  };
}
