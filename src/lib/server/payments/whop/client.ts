import { WhopClient, WhopEnvironment } from "@whop/sdk";
import type { WhopConfig } from "./config";
import { normalizeDispute, normalizeMembership, normalizePayment, normalizeRefund, type WhopApi } from "./engine";

/* The server's only Whop API door: the official SDK (@whop/sdk), with the API key from the env. Never reachable from the browser.
   A 404 reads as "not there" (null); every other failure throws, so a webhook answers 5xx and Whop retries later. */

export function whopSdk(c: WhopConfig): WhopClient {
  return new WhopClient({ token: c.apiKey, environment: c.environment === "production" ? WhopEnvironment.Production : WhopEnvironment.Sandbox, maxRetries: 1, timeoutInSeconds: 8 });
}

const notFound = (e: unknown) => {
  const s = (e as { statusCode?: number; status?: number })?.statusCode ?? (e as { status?: number })?.status;
  return s === 404;
};

async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (notFound(e)) return null;
    throw e;
  }
}

const plain = (o: unknown) => JSON.parse(JSON.stringify(o ?? {})) as Record<string, unknown>;

export function whopApi(c: WhopConfig): WhopApi {
  const sdk = whopSdk(c);
  return {
    async membership(id) {
      const m = await orNull(sdk.memberships.retrieve({ id }));
      return m ? normalizeMembership(plain(m)) : null;
    },
    async payment(id) {
      const p = await orNull(sdk.payments.retrieve({ id }));
      return p ? normalizePayment(plain(p)) : null;
    },
    async refund(id) {
      const r = await orNull(sdk.refunds.retrieve({ id }));
      return r ? normalizeRefund(plain(r)) : null;
    },
    async dispute(id) {
      const d = await orNull(sdk.disputes.retrieve({ id }));
      return d ? normalizeDispute(plain(d)) : null;
    },
  };
}

/** the manage address Whop gives for one membership (null when Whop withholds it) — read fresh, never stored */
export async function manageUrlFor(c: WhopConfig, membershipId: string): Promise<string | null> {
  const m = await orNull(whopSdk(c).memberships.retrieve({ id: membershipId }));
  const url = (plain(m).manage_url as string | null | undefined) ?? null;
  return typeof url === "string" && /^https:\/\/([a-z0-9-]+\.)*whop\.com\//.test(url) ? url : null;
}

/** stop renewal at the period's end (access stays until then), or reverse a scheduled cancellation — Whop's own supported update */
export async function setCancelAtPeriodEnd(c: WhopConfig, membershipId: string, cancel: boolean) {
  const m = await whopSdk(c).memberships.update({ id: membershipId, cancel_at_period_end: cancel });
  return normalizeMembership(plain(m));
}

/** a checkout the server makes (Flow B): our correlation id and user id ride Whop's metadata to the membership and every payment */
export async function createCheckout(c: WhopConfig, o: { planId: string; correlationId: string; userId: string; planKey: string; redirectUrl: string }) {
  const r = await whopSdk(c).checkoutConfigurations.create({
    account_id: c.accountId,
    variant_id: o.planId,
    metadata: { rm_c: o.correlationId, rm_u: o.userId, rm_p: o.planKey, rm_env: c.environment },
    redirect_url: o.redirectUrl,
  });
  const j = plain(r);
  return { id: String(j.id ?? ""), purchaseUrl: typeof j.purchase_url === "string" ? j.purchase_url : null };
}
