import { cleanExchange, dayIn } from "../exchange-rules.ts";
import { whoSpends } from "./context.ts";
import { createSpendLedger, type Basis, type Sql, type SpendLedger } from "./ledger.ts";
import { cleanPolicy, isSpendRefusal, limitsOf, nothingWasBought, SpendRefusedError, type RefusalReason, type SpendPolicy } from "./policy.ts";
import { isFree, listPrice, priceOf, spendProvider, type Price, type SpendKind, type Units } from "./prices.ts";

/* ------------------------------------------------------------------ */
/*  THE GATE BEFORE EVERY PROVIDER — ask, call, close.                 */
/*                                                                     */
/*    const gate = await openSpend({ kind, provider, model, most });   */
/*    … the provider is called …                                       */
/*    gate.settle(units, "reported")  |  gate.failed(err)               */
/*                                                                     */
/*  A refusal is thrown BEFORE the provider is asked, so nothing that   */
/*  is already running is ever cut: a running call has its hold.        */
/*  While the budget is enforced and the ledger cannot be reached, paid */
/*  calls are refused; free models go on answering.                     */
/* ------------------------------------------------------------------ */

export interface SpendAsk {
  kind: SpendKind;
  provider: string;
  model: string;
  /** the most this call can use */
  most: Units;
  /** the end of an answer already being given: written down, never refused */
  finishing?: boolean;
  operation?: string;
  ttlMs?: number;
}
export interface Gate {
  id: string | null;
  price: Price | null;
  settle(units: Units, basis: Basis): void;
  /** the call ended badly: nothing bought, or nobody knows */
  failed(err: unknown): void;
}

interface Rules { policy: SpendPolicy; dailyUsd: number; tz: string }
const TTL_MS = 15 * 60_000;
const RULES_MS = 15_000;
let rules: { at: number; value: Rules } | null = null;
let ledgerOnce: SpendLedger | null = null;

export async function spendLedger(): Promise<SpendLedger> {
  if (!ledgerOnce) {
    const { db } = await import("@/lib/db");
    ledgerOnce = createSpendLedger(db as unknown as Sql);
  }
  return ledgerOnce;
}

/** The founder's rules. A failed read keeps the last known ones: a lost database never opens a closed gate. */
export async function spendRules(fresh = false): Promise<Rules> {
  if (!fresh && rules && Date.now() - rules.at < RULES_MS) return rules.value;
  try {
    const { db } = await import("@/lib/db");
    const rows = await db.platformConfig.findMany({ where: { key: { in: ["spend_policy", "exchange"] } } });
    const of = (k: string) => rows.find((r: { key: string }) => r.key === k)?.value;
    const x = cleanExchange(of("exchange") ?? {});
    rules = { at: Date.now(), value: { policy: cleanPolicy(of("spend_policy")), dailyUsd: x.dailyProviderBudget, tz: x.resetTimeZone } };
  } catch {
    if (!rules) return { policy: cleanPolicy(null), dailyUsd: 0, tz: "Europe/Tirane" };
    rules.at = Date.now();
  }
  return rules.value;
}
export function forgetSpendRules(): void {
  rules = null;
}

/** beside the answer: never awaited by the visitor, kept alive after the response */
function later(work: () => Promise<unknown>): void {
  const quiet = async () => {
    try {
      await work();
    } catch (err) {
      /* the hold stays: at its end it counts in full, so a lost note can only overstate the spending */
      console.error("[spend] not written:", err instanceof Error ? err.message.slice(0, 160) : "unknown");
    }
  };
  void import("next/server").then(({ after }) => after(quiet)).catch(() => void quiet());
}

async function priceFor(kind: SpendKind, provider: string, model: string): Promise<Price | null> {
  if (kind === "text") {
    const { activePrice } = await import("@/lib/server/provider-prices");
    const own = await activePrice(provider, model).catch(() => null);
    if (own) return { per: "token", in: own.inputPerMtokMicro, out: own.outputPerMtokMicro, cached: own.cachedInputPerMtokMicro ?? undefined };
  }
  return listPrice(kind, provider, model);
}

const OPEN: Gate = { id: null, price: null, settle: () => undefined, failed: () => undefined };

export async function openSpend(ask: SpendAsk): Promise<Gate> {
  const { policy, dailyUsd, tz } = await spendRules();
  if (policy.mode === "off") return OPEN;
  const enforce = policy.mode === "enforce" && !ask.finishing;
  const who = whoSpends();
  const provider = spendProvider(ask.provider);
  const day = dayIn(tz);
  const refuse = (reason: RefusalReason): never => {
    console.warn(JSON.stringify({ kind: "spend_refused", reason, provider, model: ask.model, op: ask.operation ?? who.operation }));
    if (reason !== "ledger") later(async () => (await spendLedger()).noteRefused(day));
    throw new SpendRefusedError(reason, ask.kind === "text" ? `${provider} chat` : provider);
  };
  const price = await priceFor(ask.kind, provider, ask.model);
  if (!price && enforce) refuse("no_price");
  const entry = {
    day, kind: ask.kind, provider, model: ask.model, operation: ask.operation ?? who.operation, category: who.category, channel: who.channel,
    userId: who.userId, requestId: who.requestId, estimateMicro: price ? priceOf(price, ask.most) : 0, ttlMs: ask.ttlMs ?? TTL_MS,
  };

  /* a free model asks nobody: it is written down when it has answered */
  if (!price || isFree(price)) {
    let done = false;
    return {
      id: null, price,
      settle: (units, basis) => {
        if (done) return;
        done = true;
        later(async () => (await spendLedger()).record(entry, 0, basis, units));
      },
      failed: () => { done = true; },
    };
  }

  let id: string;
  try {
    const held = await (await spendLedger()).hold(entry, limitsOf(policy, dailyUsd), !enforce);
    if (!held.ok) return refuse(held.reason);
    id = held.id;
  } catch (err) {
    if (isSpendRefusal(err)) throw err;
    console.error("[spend] the ledger did not answer:", err instanceof Error ? err.message.slice(0, 160) : "unknown");
    if (enforce) refuse("ledger");
    return { ...OPEN, price };
  }
  let done = false;
  const close = (status: "settled" | "released" | "assumed", cost: number | null, basis: Basis | null, units?: Units) => {
    if (done) return;
    done = true;
    later(async () => (await spendLedger()).close(id, status, cost, basis, units));
  };
  return {
    id, price,
    settle: (units, basis) => close("settled", priceOf(price, units), basis, units),
    failed: (err) => (nothingWasBought(err) ? close("released", 0, null) : close("assumed", null, "assumed")),
  };
}

/** one whole call: `run` returns its answer and what it used */
export async function spend<T>(ask: SpendAsk, run: () => Promise<{ value: T; units: Units; basis: Basis }>): Promise<T> {
  const gate = await openSpend(ask);
  try {
    const { value, units, basis } = await run();
    gate.settle(units, basis);
    return value;
  } catch (err) {
    gate.failed(err);
    throw err;
  }
}
