import { spendLedger } from "./guard.ts";
import { listPrice, priceOf } from "./prices.ts";

/** a call shorter than this is counted as this long: opening the line already costs */
const LEAST_S = 10;

export async function closeLiveCall(id: string): Promise<boolean> {
  const { db } = await import("@/lib/db");
  const e = await db.spendEntry.findUnique({ where: { id }, select: { kind: true, provider: true, model: true, status: true, createdAt: true } });
  if (!e || e.kind !== "live" || e.status !== "held") return false;
  const price = listPrice("live", e.provider, e.model);
  if (!price) return false;
  const seconds = Math.max(LEAST_S, Math.ceil((Date.now() - e.createdAt.getTime()) / 1000));
  return (await spendLedger()).close(id, "settled", priceOf(price, { seconds }), "estimate", { seconds });
}
