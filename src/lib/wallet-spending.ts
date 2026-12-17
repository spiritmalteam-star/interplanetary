/* ------------------------------------------------------------------ */
/*  WHERE THE CREDITS WENT — pure arithmetic over a person's own       */
/*  credit ledger rows (no I/O; the route reads, this counts).         */
/*  Spends are negative rows; a failed creation's automatic return is */
/*  a positive row of the same kind carrying refundOf; purchases and  */
/*  membership credits are their own kinds. Nothing internal (costs,   */
/*  providers, multipliers) is ever part of the answer.                */
/* ------------------------------------------------------------------ */

export const SPEND_LABELS: Record<string, string> = {
  AKASHIC: "Akashic readings",
  ART_X: "ArtX images",
  LIGHT_CODES: "Aether music",
  DREAM_BOOK: "Books",
  ME_API: "BridgeX API",
  ME_MCP: "BridgeX MCP",
  CHAT: "Conversations",
  ILLUSTRATE: "Illustrated answers",
};

export const ADD_LABELS: Record<string, string> = {
  TOPUP_PURCHASE: "Credits purchased",
  SUBSCRIPTION_GRANT: "Membership credits",
};

export interface LedgerIn {
  actionType: string;
  creditsDeducted: number;
  metadata?: unknown;
  createdAt: Date | string;
}

export interface SpendCategory {
  key: string;
  label: string;
  /** credits actually kept (spent minus automatic returns) */
  credits: number;
  /** creations charged */
  count: number;
  /** credits given back automatically because a creation failed */
  returned: number;
}

export interface SpendingSummary {
  days: number;
  spent: number;
  returned: number;
  added: number;
  categories: SpendCategory[];
  /** credits kept per day, oldest first (UTC dates) */
  daily: { date: string; credits: number }[];
}

const isReturn = (m: unknown) => !!m && typeof m === "object" && typeof (m as { refundOf?: unknown }).refundOf === "string";

export function summarizeSpending(rows: LedgerIn[], days: number, now = new Date()): SpendingSummary {
  const cats = new Map<string, SpendCategory>();
  const perDay = new Map<string, number>();
  let added = 0;
  for (const r of rows) {
    const n = Math.trunc(r.creditsDeducted);
    if (ADD_LABELS[r.actionType]) {
      if (n > 0) added += n;
      continue;
    }
    const spendKind = n < 0 || isReturn(r.metadata);
    if (!spendKind) continue; // gifts, the house's own deposits: not spending
    const c = cats.get(r.actionType) ?? { key: r.actionType, label: SPEND_LABELS[r.actionType] ?? "Other", credits: 0, count: 0, returned: 0 };
    const day = new Date(r.createdAt).toISOString().slice(0, 10);
    if (n < 0) {
      c.credits += -n;
      c.count += 1;
      perDay.set(day, (perDay.get(day) ?? 0) - n);
    } else {
      c.credits -= n;
      c.returned += n;
      perDay.set(day, (perDay.get(day) ?? 0) - n);
    }
    cats.set(r.actionType, c);
  }
  const categories = [...cats.values()].map((c) => ({ ...c, credits: Math.max(0, c.credits) })).sort((a, b) => b.credits - a.credits || b.count - a.count);
  const daily: { date: string; credits: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10);
    daily.push({ date: d, credits: Math.max(0, perDay.get(d) ?? 0) });
  }
  return {
    days,
    spent: categories.reduce((a, c) => a + c.credits, 0),
    returned: categories.reduce((a, c) => a + c.returned, 0),
    added,
    categories,
    daily,
  };
}
