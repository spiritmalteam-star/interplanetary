import { db } from "@/lib/db";
import { costMicro, type ParsedUsage } from "@/lib/server/usage-parse";
import { activePrice } from "@/lib/server/provider-prices";
import { quoteOperation } from "@/lib/economics-core";
import { loadEconomics } from "@/lib/server/economics-config";

/* ------------------------------------------------------------------ */
/*  THE WITNESS — every AI operation is recorded server-side.          */
/*                                                                     */
/*  UsageEvent rows carry who, what, which provider, how many tokens   */
/*  (when the provider tells), how long it took and whether it         */
/*  succeeded. Clients never declare their own usage — the server      */
/*  measures. Errors are logged without secrets, never without shape.  */
/* ------------------------------------------------------------------ */

export interface UsageInput {
  userId: string;
  workspaceId?: string | null;
  operation: string;
  provider?: string;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  creditsCharged?: number;
  latencyMs?: number | null;
  success: boolean;
  error?: string | null;
  requestId?: string | null;
  httpStatus?: number | null;
  attempts?: number | null;
  fallbackUsed?: boolean | null;
  requestedModel?: string | null;
  /** provider-REPORTED usage for this request (null/undefined = not reported) */
  usage?: ParsedUsage | null;
}

function briefError(message: string | undefined | null): string | null {
  if (!message) return null;
  /* keep the shape, drop any payload that could carry a secret */
  return message.replace(/[A-Za-z0-9_\-]{24,}/g, "[redacted]").slice(0, 200);
}

export async function recordUsage(input: UsageInput): Promise<void> {
  if (input.userId.startsWith("stateless:")) return; // no database, no witness
  try {
    const usage = input.usage ?? null;
    /* the cost is an ESTIMATE from reported tokens and a founder-entered
       price version — absent either, it stays null (unavailable) */
    let estCostMicro: number | null = null;
    let pricingVersionId: string | null = null;
    if (usage && input.provider && input.provider !== "none") {
      const price = await activePrice(input.provider, input.model ?? null);
      if (price) {
        estCostMicro = costMicro(usage, price);
        pricingVersionId = price.id;
      }
    }
    /* SHADOW PRICING — what the founder's law would charge for this very
       operation (2x the estimated provider cost by default, fractional
       credits). Recorded beside the usage; nothing is billed from it. */
    let shadow: { priceMicroUsd: number; shadowMicroCredits: number; mechanism: string } | null = null;
    /* OFF until migration 9_shadow_pricing is applied (SHADOW_PRICING=on) —
       an unapplied column would otherwise cost the witness its row */
    if (estCostMicro !== null && process.env.SHADOW_PRICING === "on") {
      try {
        const q = quoteOperation(estCostMicro, input.operation, "universal", await loadEconomics());
        shadow = { priceMicroUsd: q.priceMicroUsd, shadowMicroCredits: q.microCredits, mechanism: q.mechanism };
      } catch {
        /* the shadow never disturbs the witness */
      }
    }
    await db.usageEvent.create({
      data: {
        ...(shadow ?? {}),
        userId: input.userId,
        workspaceId: input.workspaceId ?? null,
        operation: input.operation.slice(0, 60),
        provider: (input.provider ?? "none").slice(0, 40),
        model: input.model?.slice(0, 80) ?? null,
        inputTokens: usage?.inputTokens ?? input.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? input.outputTokens ?? null,
        cachedTokens: usage?.cachedTokens ?? null,
        reasoningTokens: usage?.reasoningTokens ?? null,
        tokensSource: usage ? "provider" : null,
        pricingVersionId,
        estCostMicro,
        creditsCharged: Math.max(0, Math.round(input.creditsCharged ?? 0)),
        latencyMs: input.latencyMs ?? null,
        success: input.success,
        error: briefError(input.error),
        requestId: input.requestId?.slice(0, 64) ?? null,
        httpStatus: input.httpStatus ?? null,
        attempts: input.attempts ?? null,
        fallbackUsed: input.fallbackUsed ?? null,
        requestedModel: input.requestedModel?.slice(0, 80) ?? null,
        deployment: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null,
      },
    });
  } catch (err) {
    /* a missing witness never breaks a working world */
    console.error("[usage] record failed:", err instanceof Error ? err.message : err);
  }
}

/** Rough server-side token estimate when the provider stays silent
    (~4 chars per token for the latin sky, closer for CJK). */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}
