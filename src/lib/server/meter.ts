import { isCofounderSession } from "@/lib/server/cofounder";
import {
  isUniqueViolation,
  parseIdempotencyKey,
  spendClaimId,
  SPEND_CLAIM_TYPE,
} from "@/lib/server/idempotency-keys";
import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import {
  ANON_COOKIE,
  emailGateRequired,
  isKeeperFree,
  resolveVisitor,
  withAnonCookie,
  type Visitor,
} from "@/lib/server/access";
import { costOf } from "@/lib/server/costs";
import { creditsEnforced, spendCredits } from "@/lib/server/credits";
import { getExchangeConfig } from "@/lib/server/exchange-config";
import { firstAnswerVisitor, releaseTaste, takeTaste, withoutPlan, type Verdict } from "@/lib/server/allowance";
import { PLAN_ONLY, engineCategory } from "@/lib/server/taste-core";
import { MAKERS_RESTING_CODE, MAKERS_RESTING_MESSAGE, makersResting } from "@/lib/server/house-signals";
import { housePicturesOn } from "@/lib/server/house-pictures";
import { GATES, rateLimit, requestIp } from "@/lib/server/rate-limit";
import { AKASHIC_OPERATIONS } from "@/lib/akashic-policy-core";
import { reserveAkashic, releaseAkashicHold } from "@/lib/server/akashic-policy";
import { refreshAllocationOverrides } from "@/lib/server/model-allocation-config";
import { anonBirthGift } from "@/lib/server/anon-gift";
import { recordUsage } from "@/lib/server/usage";
import { runSpending } from "@/lib/server/spend/context";
import { depthKeyOf, perPageCredits } from "@/lib/book-pricing";
import {
  WALLET_COSTS,
  WALLET_OPERATIONS,
  ensureWallet,
  fullBirthGift,
  refundWalletCredits,
  servicePrices,
  spendWalletCredits,
  walletEnforced,
  type WalletActionType,
} from "@/lib/server/wallet";
import { ensureVisitorProvisions } from "@/lib/server/workspace";
import { resolveProvider } from "@/lib/zai-client";
import {
  lastServedModelOf,
  lastServedProviderOf,
  runWithAiTrace,
} from "@/lib/server/ai-trace";

/** The wallet cannot be weighed (database unreachable): a paid door
    FAILS CLOSED — nothing runs, nothing is charged, nothing is assumed.
    The answer is recoverable: the caller may simply ask again. */
function walletUnavailable(visitor: Visitor | null): NextResponse {
  const res = NextResponse.json(
    {
      error: "WALLET_UNAVAILABLE",
      message:
        "The purse cannot be weighed just now, so nothing was run and nothing was charged. Please try again in a moment.",
      retryable: true,
    },
    { status: 503, headers: { "Retry-After": "5", "cache-control": "private, no-store" } }
  );
  return visitor ? withAnonCookie(res, visitor) : res;
}

/* ------------------------------------------------------------------ */
/*  THE METERED DOOR — the usage engine every AI route walks through.  */
/*                                                                     */
/*  AUTHENTICATE → AUTHORIZE (rate limit by plan) → WEIGH THE WALLET → */
/*  EXECUTE → RECORD USAGE → (legacy ledger when CREDITS_ENFORCED).    */
/*                                                                     */
/*  The handler stays exactly the route it was; the meter adds:        */
/*    - the visitor (signed passage or anonymous keeper)               */
/*    - the flood-gate (per plan, per identity)                        */
/*    - the wallet's weigh (pre-execution, the five gated doors: an    */
/*      empty purse is answered 402 at once; a stumbling door refunds) */
/*    - the witness (UsageEvent with latency & success)                */
/*    - the legacy ledger (atomic deduction AFTER a successful answer, */
/*      only while CREDITS_ENFORCED=true)                              */
/*                                                                     */
/*  The wallet's law RESTS by default — THE FREE LAW: the whole house  */
/*  stands free, and WALLET_ENFORCED=true in the vault stands the      */
/*  purse up again; the legacy ledger only witnesses until             */
/*  CREDITS_ENFORCED=true.                                             */
/* ------------------------------------------------------------------ */

export interface MeterContext {
  visitor: Visitor;
  userId: string;
  workspaceId: string | null;
  /** The ledger row of the pre-execution wallet draw — a stumbling
      door gives its light back through it. Null when not weighed. */
  walletLedgerId: string | null;
  /** Extra cost painted mid-handler (e.g. an image inside a chat). */
  chargeExtra: (cost: number, label: string) => void;
  /** THE CREATION DID NOT FINISH — a handler that answered 200 but whose work failed later (a stream that ends in an
      error, an inner step that fell) gives the draw back through this. Safe to call more than once; the wallet's own
      refund claim keeps it to one return. */
  refund: (reason?: string) => Promise<void>;
}

export type MeteredHandler = (
  req: NextRequest,
  ctx: MeterContext
) => Promise<Response>;

/* ----------------- the dynamic weigh (per-ask prices) ----------------
   Two doors carry their own per-ask price instead of a flat one:
   - the MUSIC CHAMBER: only the weave (compose) is weighed — preview
     2 · full song 5 · the endless loop 15. The brief, its refinement
     and the Lyrics Laboratory are free — the conversation of making.
     The loop's continuation parts (2..n) ride free: the journey was
     weighed once when its first part began.
   - the BOOK LOOM: only a book's birth (phase "open") is weighed —
     short 15 · extended 40. The turning of pages and every closing
     ride free: the volume was weighed when it was conjured. */
interface BodyWeigh {
  actionType: WalletActionType;
  cost: number;
  description: string;
}

async function bodyWeighFor(operation: string, req: NextRequest): Promise<BodyWeigh | null> {
  if (operation === "illustrate") {
    /* ONE illustrated answer: 5–8 pictures from one painted grid, priced by its size (founder-configurable) */
    const b = (await req.clone().json().catch(() => null)) as { size?: string } | null;
    const prices = await servicePrices();
    const big = b?.size === "2K";
    return { actionType: "ILLUSTRATE", cost: big ? prices.illustrate2k : prices.illustrate1k, description: `illustrated answer — ${big ? "2K" : "1K"}` };
  }
  if (operation === "light_codes") {
    const b = (await req.clone().json().catch(() => null)) as {
      compose?: boolean;
      length?: string;
      loopPart?: { index?: number } | null;
    } | null;
    if (!b?.compose) return null;
    /* THE JOURNEY'S CONTINUATION PARTS RIDE FREE — for the endless
       journey AND for the full song's own two movements (both carry
       the journey's loopPart): the weave was weighed once, at its
       first part. */
    if (b.loopPart && Number(b.loopPart.index) > 1) return null;
    const prices = await servicePrices();
    const kind =
      b.length === "loop" ? "endless loop" : b.length === "full" ? "full song" : "preview";
    const cost =
      b.length === "loop" ? prices.musicLoop : b.length === "full" ? prices.musicFull : prices.musicPreview;
    return { actionType: "LIGHT_CODES", cost, description: `the music weave — ${kind}` };
  }
  if (operation === "dream_book") {
    const b = (await req.clone().json().catch(() => null)) as {
      phase?: string;
      span?: number;
      config?: {
        volume?: string;
        level?: string;
        age?: string;
        tale?: string;
        topic?: string;
        wishes?: string;
        pages?: number;
      };
    } | null;
    if (!b) return null;
    /* THE PRESS ROOM RIDES FREE — the studio phases (bible, edit,
       repair, art, plate, seal) are the editorial workshop around the
       volume; only the WEAVING itself is weighed. */
    const phase = String(b.phase ?? "next");
    if (!(phase === "open" || phase === "next" || phase === "extend" || phase === "close"))
      return null;
    /* THE HONEST WEIGH — page by page, at the telling's own depth and
       the reader's own page measure. The loom charges stride by
       stride as it weaves: what a pause or a cancel leaves unwoven
       was never drawn from the purse. */
    const spanRaw = Number(b.span);
    const span =
      phase === "open"
        ? Math.min(2, Math.max(1, Number.isFinite(spanRaw) ? Math.round(spanRaw) : 2))
        : phase === "next"
          ? Math.min(8, Math.max(2, Number.isFinite(spanRaw) ? Math.round(spanRaw) : 4))
          : 2;
    const perPage = perPageCredits(b.config?.level, b.config?.age);
    const cost = Math.max(1, Math.ceil(span * perPage));
    return {
      actionType: "DREAM_BOOK",
      cost,
      description: `the book loom — ${span} ${span === 1 ? "page" : "pages"} woven (${phase}, depth ${depthKeyOf(b.config?.level)})`,
    };
  }
  return null;
}

/* THE OPEN HOUSE'S ONE CONDITION (founder, 2026-12-26: "open access only when signed in") — every engine asks for an account.
   These few doors only keep the page itself working and stay as they were. */
const GUEST_DOORS = new Set(["account_settings", "processes-list", "processes-resume", "orb_cables"]);
/* creations that rest while the makers' credit is spent: said at once, before anything is charged or awaited */
const MAKER_DOORS = new Set(["illustrate", "light_codes"]);

export function meterRoute(operation: string, handler: MeteredHandler) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const started = Date.now();
    /* THE REQUEST'S OWN NAME — one id that walks the whole door: every
       log line, every witness row and every answer header carries it,
       so a support question can be traced end to end (§26 observability) */
    const requestId = crypto.randomUUID();
    let visitor: Visitor | null = null;
    let workspaceId: string | null = null;
    let userId = "unknown";
    let planLimit = GATES.ai.limit;
    let refundedInStream = false;
      let extraCost = 0;
    let walletLedgerId: string | null = null;
    let walletSpent = 0;
    let akashicHold: string | null = null;
    let taste: Verdict | null = null;
    let served = false;

    try {
      const firstAnswer = firstAnswerVisitor(req);
      visitor = firstAnswer ?? (await resolveVisitor(req));
      userId = visitor.user.id;
      await refreshAllocationOverrides();

      /* Some worlds resolve their own visitor to lay transmissions in the
         library. When the meter just minted a fresh anonymous identity,
         stamp it onto the request so every later resolution inside this
         same request finds the SAME keeper — never a second, orphaned one. */
      if (visitor.freshAnon) {
        try {
          req.cookies.set(ANON_COOKIE, visitor.anonId);
        } catch {
          /* the request object keeps its silence — the cookie still rides
             home on the response */
        }
      }

      /* THE PARALLEL HALL — the provisions and the dynamic weigh (the
         body's own per-ask price) run side by side: they never depend
         on one another, so the door answers after one hall's wait. */
      const [provisionsRes, dynamicWeighRes] = await Promise.allSettled([
        userId.startsWith("stateless:")
          ? Promise.resolve(null)
          : ensureVisitorProvisions(userId),
        bodyWeighFor(operation, req),
      ]);
      if (provisionsRes.status === "fulfilled" && provisionsRes.value) {
        workspaceId = provisionsRes.value.workspaceId;
        planLimit = Math.max(
          GATES.ai.limit,
          provisionsRes.value.plan.rateLimitPerMinute
        );
      } else if (provisionsRes.status === "rejected") {
        /* provisions rest when the database rests — the world stays open */
      }
      const dynamicWeigh =
        dynamicWeighRes.status === "fulfilled" ? dynamicWeighRes.value : null;

      const exchange = await getExchangeConfig();
      const isGuest = visitor.user.email.startsWith("anon:") || userId.startsWith("stateless:");
      /* THE FREE TRIES (founder, 2026-12-30): the engines behind their own doors are counted with their Mirror; the narrator and the
         pictures open with a plan */
      if (exchange.freeTaste && !firstAnswer && !isKeeperFree(visitor.user) && !isCofounderSession(visitor.user)) {
        const closed = PLAN_ONLY[operation];
        if (closed && (await withoutPlan(visitor.user))) {
          return withAnonCookie(NextResponse.json({ error: closed, code: "needs_plan" }, { status: 403, headers: { "cache-control": "no-store" } }), visitor);
        }
        const category = engineCategory(operation);
        taste = category ? await takeTaste(req, category, exchange, visitor) : null;
        if (taste && !taste.ok) {
          return withAnonCookie(NextResponse.json({ error: taste.message, code: taste.code }, { status: taste.status, headers: { "cache-control": "no-store" } }), visitor);
        }
      }
      if ((exchange.openToMembers || exchange.freeTaste) && isGuest && !GUEST_DOORS.has(operation) && !firstAnswer && !taste) {
        return withAnonCookie(
          NextResponse.json(
            { error: "Sign in or create a free account to use this.", code: "sign_in_required" },
            { status: 401, headers: { "cache-control": "no-store" } }
          ),
          visitor
        );
      }
      /* the house's own painter does not rest when Google's credit does */
      if (dynamicWeigh && MAKER_DOORS.has(operation) && !(operation === "illustrate" && housePicturesOn()) && (await makersResting())) {
        return withAnonCookie(
          NextResponse.json(
            { error: MAKERS_RESTING_MESSAGE, code: MAKERS_RESTING_CODE },
            { status: 503, headers: { "cache-control": "no-store", "retry-after": "600" } }
          ),
          visitor
        );
      }

      /* the flood-gate: per identity, sized by plan */
      const gate = rateLimit(`ai:${userId}`, { limit: planLimit, windowMs: GATES.ai.windowMs });
      if (!gate.ok) {
        await recordUsage({
          userId,
          workspaceId,
          operation,
          provider: "none",
          success: false,
          error: "rate_limited",
          latencyMs: Date.now() - started,
        });
        return withAnonCookie(
          NextResponse.json(
            { error: "The sky needs a breath. Try again in a moment." },
            { status: 429, headers: { "retry-after": String(gate.retryAfterSec) } }
          ),
          visitor
        );
      }

      /* AKASHIC'S FAIR USE — free for everyone, bounded for everyone:
         the founder's per-visitor allowance and shared budgets speak
         honestly here, before any provider is asked */
      if (AKASHIC_OPERATIONS.has(operation)) {
        const verdict = await reserveAkashic(userId);
        if (!verdict.ok) {
          await recordUsage({
            userId,
            workspaceId,
            operation,
            provider: "none",
            success: false,
            error: `akashic_${verdict.reason}`,
            latencyMs: Date.now() - started,
          });
          return withAnonCookie(
            NextResponse.json(
              { error: verdict.message, limit: verdict.reason },
              verdict.reason === "unavailable"
                ? { status: 503, headers: { "retry-after": "300" } }
                : { status: 429, headers: { "retry-after": "3600" } }
            ),
            visitor
          );
        }
        akashicHold = verdict.holdId ?? null;
      }

      const ctx: MeterContext = {
        visitor,
        userId,
        workspaceId,
        walletLedgerId: null,
        chargeExtra: (cost) => {
          extraCost += cost;
        },
        refund: async (reason) => {
          await releaseTaste(req);
          const id = ctx.walletLedgerId;
          if (!id || refundedInStream) return;
          refundedInStream = true;
          console.log(JSON.stringify({ kind: "wallet_refund_in_stream", op: operation, requestId, reason: (reason ?? "unfinished").slice(0, 80) }));
          await refundWalletCredits(userId, id).catch(() => undefined);
        },
      };

      /* ---------- the wallet's weigh — BEFORE the door serves ----------
         THE ECONOMY'S LAW: the conversation is free forever. The paid
         creations draw their price from the visitor's own wallet
         first — an empty purse is answered at once with 402
         INSUFFICIENT_CREDITS. THE QUIET KEEPER'S OWN LIGHT: the birth
         gift is spendable by every passage — signed or anonymous —
         so the anonymous purse is weighed like any other: while it
         can pay, it pays; only a DRY purse asks for a passage (401
         SIGN_IN_REQUIRED), and the ask carries the purse's true
         balance so the unlock modal speaks the truth. THE ONE
         EXCEPTION — the verified keeper (the ADMIN role bound in the
         database, seeded by ADMIN_EMAIL at boot) walks through every
         paid door without their purse being drawn: their real usage
         is still recorded below, never billed. When a door stumbles,
         the exact draw is refunded. */
      const flatAction = WALLET_OPERATIONS[operation];
      const weigh = flatAction
        ? {
            actionType: flatAction,
            cost: WALLET_COSTS[flatAction] ?? 0,
            description: `the ${operation} door — weighed before serving`,
          }
        : dynamicWeigh;
      /* the co-founder (founder, 2026-12-24) walks the paid doors free as well — usage still recorded below, never billed */
      const keeperFree = isKeeperFree(visitor.user) || isCofounderSession(visitor.user);
      /* while payments are paused nobody could buy credits, so a signed-in creation draws none (founder, 2026-12-26) */
      const pausedFree = !!firstAnswer || !!taste || (exchange.paymentsPaused && !isGuest);

      /* THE VERIFICATION GATE — a paid door stands open only to a
         passage that has proven its mailbox: an email-and-password
         account still wearing its unverified dress is answered 403
         EMAIL_UNVERIFIED BEFORE any purse is drawn (a direct API call
         cannot walk around it — the gate lives ahead of the weigh).
         Anonymous keepers and Google's own verified identities pass
         untouched; the free doors never ask. */
      if (weigh && weigh.cost > 0 && walletEnforced() && !keeperFree && !pausedFree) {
        if (emailGateRequired(visitor.user)) {
          await recordUsage({
            userId,
            workspaceId,
            operation,
            provider: "none",
            success: false,
            error: "email_unverified",
            latencyMs: Date.now() - started,
          });
          return withAnonCookie(
            NextResponse.json(
              {
                error: "EMAIL_UNVERIFIED",
                message:
                  "Confirm your email first — the letter's key opens the paid doors. Check your inbox (or ask for a fresh letter from your profile).",
                code: "email_unverified",
              },
              { status: 403, headers: { "cache-control": "private, no-store" } }
            ),
            visitor
          );
        }
      }

      if (
        weigh &&
        weigh.cost > 0 &&
        walletEnforced() &&
        !userId.startsWith("stateless:") &&
        !pausedFree &&
        !keeperFree
      ) {
        if (visitor.user.email.startsWith("anon:")) {
          /* the quiet keeper's purse — the same weigh every passage
             walks: pay with the gift while it holds, ask for a
             passage only when the purse stands empty */
          try {
            /* a NEW anonymous passage is born with a gift only within the
               per-address daily brake (see anon-gift.ts); throws when the
               database cannot answer, which fails closed below */
            const birthGift = await anonBirthGift(userId, requestIp(req), fullBirthGift());
            const anonSnapshot = await ensureWallet(
              userId,
              birthGift === undefined ? undefined : { gift: birthGift }
            );
            /* THE SPENDABLE LAW — the gate and the draw must agree: the
               purse spends free + paid (the deposit well is a store of
               value, not a hand), so the ask is weighed against the
               spendable remainder, never a larger total. */
            const anonSpendable =
              anonSnapshot.freeCreditsRemaining + anonSnapshot.paidCreditsRemaining;
            if (anonSpendable < weigh.cost) {
              await recordUsage({
                userId,
                workspaceId,
                operation,
                provider: "none",
                success: false,
                error: "sign_in_required",
                latencyMs: Date.now() - started,
              });
              return withAnonCookie(
                NextResponse.json(
                  {
                    error: "SIGN_IN_REQUIRED",
                    required: weigh.cost,
                    current: anonSpendable,
                    actionType: weigh.actionType,
                  },
                  { status: 401 }
                ),
                visitor
              );
            }
            const anonDraw = await spendWalletCredits(userId, weigh.actionType, {
              cost: weigh.cost,
              description: weigh.description,
            });
            if (!anonDraw.ok) {
              /* a race spent the last light — the passage is asked for
                 with the purse's true remainder */
              await recordUsage({
                userId,
                workspaceId,
                operation,
                provider: "none",
                success: false,
                error: "sign_in_required",
                latencyMs: Date.now() - started,
              });
              return withAnonCookie(
                NextResponse.json(
                  {
                    error: "SIGN_IN_REQUIRED",
                    required: weigh.cost,
                    current: Math.max(0, anonDraw.total),
                    actionType: weigh.actionType,
                  },
                  { status: 401 }
                ),
                visitor
              );
            }
            walletLedgerId = anonDraw.ledgerId ?? null;
            ctx.walletLedgerId = walletLedgerId;
            walletSpent = weigh.cost;
          } catch (err) {
            /* FAIL CLOSED — the wallet cannot be weighed, so the paid
               work does not run. A draw that landed before the failure
               is given back. */
            console.error(
              `[meter:${operation}] the quiet keeper's weigh failed (closed):`,
              err instanceof Error ? err.message : err
            );
            if (walletLedgerId) {
              refundWalletCredits(userId, walletLedgerId).catch(() => undefined);
            }
            await recordUsage({
              userId,
              workspaceId,
              operation,
              provider: "none",
              success: false,
              error: "wallet_unavailable",
              latencyMs: Date.now() - started,
            }).catch(() => undefined);
            return walletUnavailable(visitor);
          }
        } else {
          try {
            const snapshot = await ensureWallet(userId);
            /* THE SPENDABLE LAW — the gate and the draw must agree: the
               purse spends free + paid, so a confirmed shortfall is
               explained with the spendable remainder, never a larger
               total that includes the sealed deposit well. */
            const spendable = snapshot.freeCreditsRemaining + snapshot.paidCreditsRemaining;
            if (spendable < weigh.cost) {
              await recordUsage({
                userId,
                workspaceId,
                operation,
                provider: "none",
                success: false,
                error: "insufficient_credits",
                latencyMs: Date.now() - started,
              });
              return withAnonCookie(
                NextResponse.json(
                  {
                    error: "INSUFFICIENT_CREDITS",
                    required: weigh.cost,
                    current: spendable,
                    planTier: snapshot.planTier,
                    actionType: weigh.actionType,
                  },
                  { status: 402 }
                ),
                visitor
              );
            }
            /* OPTIONAL IDEMPOTENCY — a client that sends `Idempotency-Key`
               gets exactly-once spending: the first call claims the key (a
               unique row), a retry of the same call is refused 409 before it
               is charged or run. Without the header nothing changes. A retry
               after a FAILED call must use a new key. */
            const idemKey = parseIdempotencyKey(req.headers.get("idempotency-key"));
            if (idemKey) {
              try {
                await db.systemEvent.create({
                  data: {
                    eventId: spendClaimId(userId, idemKey),
                    type: SPEND_CLAIM_TYPE,
                    actorType: "system",
                    actorId: userId,
                    source: "wallet",
                    payload: "{}",
                    deliveredAt: new Date(),
                  },
                });
              } catch (err) {
                if (isUniqueViolation(err)) {
                  return withAnonCookie(
                    NextResponse.json(
                      {
                        error: "DUPLICATE_REQUEST",
                        message: "This exact request was already received — nothing was charged twice.",
                      },
                      { status: 409 }
                    ),
                    visitor
                  );
                }
                return walletUnavailable(visitor); // cannot prove it is not a duplicate: fail closed
              }
            }
            const draw = await spendWalletCredits(userId, weigh.actionType, {
              cost: weigh.cost,
              description: weigh.description,
            });
            if (!draw.ok) {
              return withAnonCookie(
                NextResponse.json(
                  {
                    error: "INSUFFICIENT_CREDITS",
                    required: weigh.cost,
                    current: draw.total,
                    planTier: snapshot.planTier,
                    actionType: weigh.actionType,
                  },
                  { status: 402 }
                ),
                visitor
              );
            }
            walletLedgerId = draw.ledgerId ?? null;
            ctx.walletLedgerId = walletLedgerId;
            walletSpent = weigh.cost;
          } catch (err) {
            /* FAIL CLOSED — the wallet cannot be weighed, so the paid
               work does not run. A draw that landed before the failure
               is given back. */
            console.error(
              `[meter:${operation}] wallet weigh failed (closed):`,
              err instanceof Error ? err.message : err
            );
            if (walletLedgerId) {
              refundWalletCredits(userId, walletLedgerId).catch(() => undefined);
            }
            await recordUsage({
              userId,
              workspaceId,
              operation,
              provider: "none",
              success: false,
              error: "wallet_unavailable",
              latencyMs: Date.now() - started,
            }).catch(() => undefined);
            return walletUnavailable(visitor);
          }
        }
      }

      /* the door runs inside its own trace scope: whatever model rung
         the bridge serves during its life lands on the kept state —
         readable now (for the answer's header) and later inside after()
         (for the witness, once a streaming body has fully flowed) */
      const { result: res, state: traceState } = await runWithAiTrace(
        () => runSpending({ operation, userId, requestId }, () => handler(req, ctx)),
        operation
      );
      const servedModel = lastServedModelOf(traceState);
      if (akashicHold) {
        const hold = akashicHold;
        akashicHold = null;
        after(() => releaseAkashicHold(hold));
      }

      /* a stumbling door gives the light back — any 4xx/5xx refunds.
         THE REFUND RIDES AFTER THE ANSWER — `after` keeps the promise
         alive beyond the response freeze, so a serverless nap can
         never eat a refund (no one pays for a silence). */
      if (walletLedgerId && res.status >= 400) {
        const refundLedger = walletLedgerId;
        walletSpent = 0;
        walletLedgerId = null;
        after(() =>
          refundWalletCredits(userId, refundLedger).catch(() => undefined)
        );
      }

      /* ---------- the weighing: record & deduct after success ---------- */
      const success = res.status < 400;
      served = success;
      const totalCost = costOf(operation) + extraCost;
      let charged = 0;

      if (success && workspaceId && creditsEnforced() && !keeperFree) {
        const spend = await spendCredits(workspaceId, totalCost, { operation });
        if (!spend.ok) {
          await recordUsage({
            userId,
            workspaceId,
            operation,
            provider: "none",
            success: false,
            error: "insufficient_credits",
            latencyMs: Date.now() - started,
          });
          return withAnonCookie(
            NextResponse.json(
              {
                error:
                  "The credits for this passage have run dry. Renewal comes with the new moon — or bring more light from the account page.",
                code: "insufficient_credits",
                balance: spend.balance,
                required: spend.required,
              },
              { status: 402 }
            ),
            visitor
          );
        }
        charged = totalCost;
      }

      /* THE WITNESS WRITES AFTER THE DOOR — the usage row is laid
         beside the served answer, never in front of it: the visitor
         waits one breath less on every door. The provider and the
         serving model are named truthfully: the model column carries
         the rung that actually answered, never an assumption. The
         trace state is kept by reference so a door that streams —
         whose rung declares itself while the body flows — is still
         witnessed completely inside after(), once the stream is done. */
      const latencyMs = Date.now() - started;
      after(() => {
        /* the provider that truly answered (Gemini or its Z.ai fallback);
           the configured default only when no rung named itself */
        const providerName = lastServedProviderOf(traceState) ?? resolveProvider();
        const finalModel = lastServedModelOf(traceState);
        /* THE STRUCTURED LINE — one honest, secret-free sentence per
           served door: traceable by requestId, measurable by latency,
           attributable to its rung. No prose, no ids, no keys. */
        console.log(
          JSON.stringify({
            t: new Date().toISOString(),
            kind: "ai_door",
            op: operation,
            requestId,
            status: res.status,
            success,
            latencyMs,
            provider: providerName,
            model: finalModel,
            charged: charged + walletSpent,
            inputTokens: traceState?.usage?.inputTokens ?? null,
            outputTokens: traceState?.usage?.outputTokens ?? null,
          })
        );
        return recordUsage({
          userId,
          workspaceId,
          operation,
          provider: providerName,
          model: finalModel,
          success,
          error: success ? null : `http_${res.status}`,
          creditsCharged: charged + walletSpent,
          latencyMs,
          requestId,
          httpStatus: res.status,
          attempts: traceState?.servedModels.length || null,
          fallbackUsed: traceState
            ? new Set(traceState.servedModels).size > 1
            : null,
          requestedModel: traceState?.servedModels[0] ?? null,
          usage: traceState?.usage ?? null,
        }).catch(() => undefined);
      });

      /* A STREAM THAT BREAKS IS NOT A FINISHED CREATION — when the server's own stream errors before its end, the
         draw goes back (a visitor who closes the page themselves is not an error of ours). */
      const streamed = success && (walletLedgerId || firstAnswerVisitor(req)) && res.body && /event-stream|ndjson|octet-stream/i.test(res.headers.get("content-type") ?? "")
        ? guardStream(res.body, () => ctx.refund("stream_error"))
        : null;
      /* plain Responses (the streaming SSE lines) are wrapped so the
         anonymous cookie can still ride home on them */
      const out =
        streamed
          ? new NextResponse(streamed, { status: res.status, headers: res.headers })
          : res instanceof NextResponse
            ? res
            : new NextResponse(res.body, {
                status: res.status,
                headers: res.headers,
              });
      /* THE ANSWER NAMES ITSELF — the request's id for correlation and
         (when a sky answered) the rung that served it. Model names are
         not credentials; the directive's law asks for exactly this
         internal verifiability without exposing anything sensitive. */
      out.headers.set("x-request-id", requestId);
      if (servedModel) {
        out.headers.set("x-served-model", servedModel);
      }
      return withAnonCookie(out, visitor);
    } catch (err) {
      /* the handler itself fell — the meter keeps the door standing,
         and the wallet's pre-execution draw goes back to its owner */
      console.error(`[meter:${operation}] handler failed [requestId=${requestId}]:`, err);
      if (akashicHold) await releaseAkashicHold(akashicHold);
      if (walletLedgerId) {
        const failLedger = walletLedgerId;
        after(() =>
          refundWalletCredits(userId, failLedger).catch(() => undefined)
        );
      }
      if (visitor) {
        await recordUsage({
          userId,
          workspaceId,
          operation,
          provider: "none",
          success: false,
          error: err instanceof Error ? err.message : "handler_error",
          latencyMs: Date.now() - started,
        }).catch(() => undefined);
      }
      return NextResponse.json(
        { error: "Something went wrong. Please try again." },
        { status: 500 }
      );
    } finally {
      /* refused after the count, or the answer failed: the try goes back */
      if (!served && taste?.ok) await taste.release();
    }
  };
}

/** pass a body through unchanged; if the upstream errors before it ends, `onBreak` runs once */
function guardStream(body: ReadableStream<Uint8Array>, onBreak: () => Promise<void>): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (err) {
        await onBreak();
        controller.error(err);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}
