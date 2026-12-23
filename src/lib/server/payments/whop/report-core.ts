/* ------------------------------------------------------------------ */
/*  WHOP — PER-MEMBER FINANCIAL REPORTING (pure).                      */
/*  Money stays in its own currency (never silently converted).        */
/*  AI cost is the RECORDED provider cost (CreditLedger.rawCostUsd);   */
/*  spends with no recorded cost are estimated from the house's 2×     */
/*  rule (credits are priced at twice the provider cost, 1 credit =    */
/*  $0.001), and labelled as estimates. Margin is computed in EUR only */
/*  when the founder sets a USD→EUR rate; otherwise it says so.        */
/* ------------------------------------------------------------------ */

export const USD_PER_CREDIT = 0.001;
export const PRICE_MULTIPLE = 2; // the house's 2× AI cost pricing policy (unchanged here)

export interface RMember { membershipId: string; userId: string | null; whopUserId: string | null; planKey: string; status: string; cancelAtPeriodEnd: boolean; createdAt: Date | string }
export interface RPayment { paymentId: string; membershipId: string | null; userId: string | null; currency: string; amountMinor: number; feeMinor: number | null; refundedMinor: number; creditsGranted: number; creditsRecovered: number; verdict: string; status: string; billingReason: string | null; paidAt: Date | string | null }
export interface RUsage { creditsSpent: number; recordedCostUsd: number; uncostedCredits: number }
export interface RPlan { key: string; priceMinor: number; currency: string; periodDays: number }

export interface MemberRow {
  membershipId: string;
  userId: string | null;
  planKey: string;
  status: string;
  currency: string;
  revenueMinor: number;
  feeMinor: number;
  refundedMinor: number;
  netMinor: number;
  paidPeriods: number;
  creditsGranted: number;
  creditsRecovered: number;
  creditsConsumed: number | null;
  aiCostUsd: number | null;
  aiCostEstimated: boolean;
  marginEur: number | null;
}

const isActive = (s: string) => s === "active" || s === "trialing";
const counted = (p: RPayment) => p.status === "paid" && (p.verdict === "credited" || p.verdict === "awaiting_claim");

export function whopReport(i: {
  members: RMember[];
  payments: RPayment[];
  usage: Record<string, RUsage>;
  plans: RPlan[];
  checkouts: { created: number; completed: number };
  linkedWhopAccounts: number;
  eurPerUsd: number | null;
}) {
  const rows: MemberRow[] = i.members.map((m) => {
    const pays = i.payments.filter((p) => p.membershipId === m.membershipId && counted(p));
    const currency = pays[0]?.currency ?? i.plans.find((p) => p.key === m.planKey)?.currency ?? "EUR";
    const revenueMinor = pays.reduce((a, p) => a + p.amountMinor, 0);
    const feeMinor = pays.reduce((a, p) => a + (p.feeMinor ?? 0), 0);
    const refundedMinor = pays.reduce((a, p) => a + p.refundedMinor, 0);
    const u = m.userId ? i.usage[m.userId] : undefined;
    const estimated = u ? (u.uncostedCredits * USD_PER_CREDIT) / PRICE_MULTIPLE : 0;
    const aiCostUsd = u ? round2(u.recordedCostUsd + estimated) : null;
    const netMinor = revenueMinor - feeMinor - refundedMinor;
    const marginEur = currency === "EUR" && aiCostUsd !== null && i.eurPerUsd ? round2(netMinor / 100 - aiCostUsd * i.eurPerUsd) : null;
    return {
      membershipId: m.membershipId,
      userId: m.userId,
      planKey: m.planKey,
      status: m.status,
      currency,
      revenueMinor,
      feeMinor,
      refundedMinor,
      netMinor,
      paidPeriods: pays.length,
      creditsGranted: pays.reduce((a, p) => a + p.creditsGranted, 0),
      creditsRecovered: pays.reduce((a, p) => a + p.creditsRecovered, 0),
      creditsConsumed: u ? u.creditsSpent : null,
      aiCostUsd,
      aiCostEstimated: !!u && u.uncostedCredits > 0,
      marginEur,
    };
  });

  const byCur = <K extends keyof MemberRow>(k: K) => {
    const out: Record<string, number> = {};
    for (const r of rows) out[r.currency] = (out[r.currency] ?? 0) + (r[k] as unknown as number);
    return out;
  };

  /* MRR: active memberships that will renew, each plan price normalized from its own period to a month (365/12 days) */
  const mrr: Record<string, number> = {};
  for (const m of i.members) {
    if (!isActive(m.status) || m.cancelAtPeriodEnd) continue;
    const p = i.plans.find((x) => x.key === m.planKey);
    if (!p) continue;
    mrr[p.currency] = (mrr[p.currency] ?? 0) + Math.round((p.priceMinor * (365 / 12)) / p.periodDays);
  }

  const everPaid = rows.filter((r) => r.paidPeriods > 0);
  const stillActive = everPaid.filter((r) => isActive(r.status));
  const renewed = everPaid.filter((r) => r.paidPeriods >= 2);
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
  const ai = rows.filter((r) => r.aiCostUsd !== null);
  const paying = new Set(everPaid.map((r) => r.userId).filter(Boolean)).size;

  return {
    members: rows,
    totals: {
      revenueMinor: byCur("revenueMinor"),
      feeMinor: byCur("feeMinor"),
      refundedMinor: byCur("refundedMinor"),
      netMinor: byCur("netMinor"),
      creditsGranted: rows.reduce((a, r) => a + r.creditsGranted, 0),
      creditsRecovered: rows.reduce((a, r) => a + r.creditsRecovered, 0),
      creditsConsumed: rows.reduce((a, r) => a + (r.creditsConsumed ?? 0), 0),
      aiCostUsd: round2(ai.reduce((a, r) => a + (r.aiCostUsd ?? 0), 0)),
      aiCostHasEstimates: rows.some((r) => r.aiCostEstimated),
      marginEur: i.eurPerUsd ? round2(rows.reduce((a, r) => a + (r.marginEur ?? 0), 0)) : null,
      mrrMinor: mrr,
    },
    retention: {
      everPaid: everPaid.length,
      active: stillActive.length,
      retainedPct: pct(stillActive.length, everPaid.length),
      renewedPct: pct(renewed.length, everPaid.length),
      scheduledToEnd: i.members.filter((m) => isActive(m.status) && m.cancelAtPeriodEnd).length,
      ended: i.members.filter((m) => m.status === "canceled" || m.status === "expired" || m.status === "completed").length,
    },
    conversion: {
      checkoutsCreated: i.checkouts.created,
      checkoutsCompleted: i.checkouts.completed,
      checkoutCompletionPct: pct(i.checkouts.completed, i.checkouts.created),
      linkedWhopAccounts: i.linkedWhopAccounts,
      payingLinkedAccounts: paying,
      linkedToPayingPct: pct(paying, i.linkedWhopAccounts),
    },
    notes: [
      "Money is per currency and never converted. Net = revenue − Whop fees − refunds.",
      `AI cost = recorded provider cost; spends without a recorded cost are estimated at ${USD_PER_CREDIT} USD per credit ÷ ${PRICE_MULTIPLE} (the house's ${PRICE_MULTIPLE}× pricing), and flagged.`,
      "Credits consumed and AI cost are the account's whole use in the period, not only membership credits.",
      i.eurPerUsd ? `Margin uses REPORT_EUR_PER_USD = ${i.eurPerUsd}.` : "Margin in EUR needs REPORT_EUR_PER_USD (a rate the founder sets); until then it is not computed.",
      "MRR counts active memberships that will renew, normalized from 30 days to a month.",
    ],
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
