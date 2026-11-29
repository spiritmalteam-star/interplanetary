/* ------------------------------------------------------------------ */
/*  CREDIT RESERVATIONS — reserve → settle | release.                  */
/*                                                                     */
/*  For operations whose final cost is unknown up front (long          */
/*  generations, streams). The hold is taken atomically from the       */
/*  wallet (free first, then paid; never negative), then exactly ONE   */
/*  of settle / release closes it, enforced by a conditional UPDATE on */
/*  status. The unused part returns to the wallet; every movement is   */
/*  written to CreditLedger. The idempotency key makes a replayed      */
/*  reserve return the same hold instead of charging twice.            */
/*                                                                     */
/*  Dependency-injected (db is a parameter) so the exact same code is  */
/*  exercised against a real Postgres in CI. Integer credits only.     */
/* ------------------------------------------------------------------ */

import type { PrismaClient } from "@prisma/client";

export type ReserveResult =
  | { ok: true; reservationId: string; amount: number; replay: boolean }
  | { ok: false; reason: "insufficient" | "invalid" | "error"; have?: number };

export type CloseResult =
  | { ok: true; consumed: number; returned: number; replay: boolean }
  | { ok: false; reason: "not_found" | "invalid" | "error" };

const DEFAULT_TTL_MS = 15 * 60_000;

const isUnique = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";

export function createReservations(db: PrismaClient) {
  async function reserve(input: {
    userId: string;
    amount: number;
    idempotencyKey: string;
    operation: string;
    requestId?: string | null;
    ttlMs?: number;
  }): Promise<ReserveResult> {
    const amount = Math.floor(input.amount);
    if (!input.userId || !input.idempotencyKey || !Number.isFinite(amount) || amount <= 0) {
      return { ok: false, reason: "invalid" };
    }
    const existing = await db.creditReservation.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.userId !== input.userId) return { ok: false, reason: "invalid" };
      return { ok: true, reservationId: existing.id, amount: existing.amount, replay: true };
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await db.$transaction(async (tx) => {
          const w = await tx.userWallet.findUnique({ where: { userId: input.userId } });
          const have = w ? w.freeCreditsRemaining + w.paidCreditsRemaining : 0;
          if (!w || have < amount) return { ok: false as const, reason: "insufficient" as const, have };
          const freePart = Math.min(w.freeCreditsRemaining, amount);
          const paidPart = amount - freePart;
          const drawn = await tx.userWallet.updateMany({
            where: {
              userId: input.userId,
              freeCreditsRemaining: { gte: freePart },
              paidCreditsRemaining: { gte: paidPart },
            },
            data: {
              freeCreditsRemaining: { decrement: freePart },
              paidCreditsRemaining: { decrement: paidPart },
            },
          });
          if (drawn.count === 0) throw new Error("RACE");
          const r = await tx.creditReservation.create({
            data: {
              userId: input.userId,
              idempotencyKey: input.idempotencyKey,
              operation: input.operation.slice(0, 60),
              requestId: input.requestId ?? null,
              amount,
              freePart,
              paidPart,
              expiresAt: new Date(Date.now() + (input.ttlMs ?? DEFAULT_TTL_MS)),
            },
          });
          await tx.creditLedger.create({
            data: {
              userId: input.userId,
              actionType: "RESERVE",
              creditsDeducted: -amount,
              metadata: { reservationId: r.id, operation: input.operation, freePart, paidPart },
            },
          });
          return { ok: true as const, reservationId: r.id, amount, replay: false };
        });
      } catch (e) {
        if (isUnique(e)) {
          /* a concurrent twin with the same key won — return its hold */
          const twin = await db.creditReservation.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
          if (twin && twin.userId === input.userId) return { ok: true, reservationId: twin.id, amount: twin.amount, replay: true };
          return { ok: false, reason: "error" };
        }
        if (e instanceof Error && e.message === "RACE") continue;
        console.error("[reservations] reserve failed:", e instanceof Error ? e.message : e);
        return { ok: false, reason: "error" };
      }
    }
    return { ok: false, reason: "error" };
  }

  /** close a held reservation exactly once, returning `give = amount - consumed` to the wallet */
  async function close(reservationId: string, consumed: number, finalStatus: "settled" | "released" | "expired"): Promise<CloseResult> {
    try {
      return await db.$transaction(async (tx) => {
        const r = await tx.creditReservation.findUnique({ where: { id: reservationId } });
        if (!r) return { ok: false as const, reason: "not_found" as const };
        if (r.status !== "held") {
          const c = r.settledAmount ?? 0;
          return { ok: true as const, consumed: c, returned: r.amount - c, replay: true };
        }
        const used = Math.min(r.amount, Math.max(0, Math.floor(consumed)));
        const give = r.amount - used;
        /* the claim: only the first closer flips held -> closed */
        const claimed = await tx.creditReservation.updateMany({
          where: { id: r.id, status: "held" },
          data: { status: finalStatus, settledAmount: used, closedAt: new Date() },
        });
        if (claimed.count === 0) {
          const again = await tx.creditReservation.findUnique({ where: { id: r.id } });
          const c = again?.settledAmount ?? 0;
          return { ok: true as const, consumed: c, returned: r.amount - c, replay: true };
        }
        if (give > 0) {
          /* return to the pools the hold came from, free first-in-first-out is irrelevant: restore the exact split */
          const backFree = Math.min(r.freePart, give);
          const backPaid = give - backFree;
          await tx.userWallet.update({
            where: { userId: r.userId },
            data: {
              freeCreditsRemaining: { increment: backFree },
              paidCreditsRemaining: { increment: backPaid },
            },
          });
          await tx.creditLedger.create({
            data: {
              userId: r.userId,
              actionType: finalStatus === "settled" ? "SETTLE_RETURN" : "RESERVE_RELEASE",
              creditsDeducted: give,
              metadata: { reservationId: r.id, consumed: used, status: finalStatus },
            },
          });
        }
        return { ok: true as const, consumed: used, returned: give, replay: false };
      });
    } catch (e) {
      console.error("[reservations] close failed:", e instanceof Error ? e.message : e);
      return { ok: false, reason: "error" };
    }
  }

  return {
    reserve,
    /** actual consumption is capped at the hold: a reservation is also the maximum request cost */
    settle: (id: string, consumed: number) => close(id, consumed, "settled"),
    release: (id: string) => close(id, 0, "released"),
    /** return the holds of operations that never reported back */
    async expireStale(now = new Date()): Promise<number> {
      const stale = await db.creditReservation.findMany({ where: { status: "held", expiresAt: { lt: now } }, select: { id: true }, take: 200 });
      let n = 0;
      for (const s of stale) if ((await close(s.id, 0, "expired")).ok) n++;
      return n;
    },
  };
}
