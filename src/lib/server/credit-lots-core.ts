/* THE CREDITS' TERMS — the pure part (no database): the spending order and the reconciliation of lots with the wallet. */

export interface LotRow {
  id: string;
  kind: string;
  granted: number;
  remaining: number;
  expiresAt: Date | null;
  createdAt: Date;
}

/** the order credits are taken in: membership credits first, then the coins that end soonest */
export function spendOrder(rows: LotRow[]): LotRow[] {
  return [...rows].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "plan" ? -1 : 1;
    const ae = a.expiresAt?.getTime() ?? Infinity;
    const be = b.expiresAt?.getTime() ?? Infinity;
    return ae - be || a.createdAt.getTime() - b.createdAt.getTime();
  });
}

/**
 * Pure: brings the lots in line with the wallet's paid total. The wallet moved since the last look (spends, holds, returns,
 * refunds); the lots follow it in spending order — membership credits, then the coins that end soonest, and only then the old
 * endless credits (held before this law), so what ends is always used before what does not. A return goes back the same way,
 * never above what a lot was granted; what is left over is endless. Returns each lot's new remaining and the endless part.
 */
export function reconcileLots(rows: LotRow[], paidTotal: number, endless: number): { lots: Map<string, number>; endless: number } {
  const ordered = spendOrder(rows);
  const next = new Map(ordered.map((r) => [r.id, Math.max(0, Math.min(r.granted, r.remaining))] as const));
  let open = Math.max(0, Math.floor(endless));
  const tracked = [...next.values()].reduce((a, b) => a + b, 0) + open;
  let diff = tracked - Math.max(0, Math.floor(paidTotal));
  if (diff > 0) {
    for (const r of ordered) {
      if (diff <= 0) break;
      const have = next.get(r.id) ?? 0;
      const take = Math.min(have, diff);
      next.set(r.id, have - take);
      diff -= take;
    }
    if (diff > 0) open = Math.max(0, open - diff);
  } else if (diff < 0) {
    let back = -diff;
    for (const r of ordered) {
      if (back <= 0) break;
      const have = next.get(r.id) ?? 0;
      const put = Math.min(Math.max(0, r.granted - have), back);
      next.set(r.id, have + put);
      back -= put;
    }
    open += back;
  }
  return { lots: next, endless: open };
}
