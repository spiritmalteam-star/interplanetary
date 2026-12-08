import { AsyncLocalStorage } from "async_hooks";

/* ------------------------------------------------------------------ */
/*  THE AI WITNESS'S MEMORY — which approved model served THIS request */
/*                                                                     */
/*  Directive §16: the platform must be able to identify internally    */
/*  which approved model served each request, without exposing any     */
/*  sensitive credential. The bridge (zai-client) speaks to many rungs  */
/*  (flagship, steady rung, vision) inside one door; the meter must     */
/*  know which one actually answered before it writes the witness row.  */
/*                                                                     */
/*  AsyncLocalStorage carries that fact through the request's own       */
/*  async chain — no globals, no cross-request bleed, no route edits.   */
/*  The stored facts are model NAMES only — never keys, never prose.    */
/* ------------------------------------------------------------------ */

import type { ParsedUsage } from "@/lib/server/usage-parse";

export interface AiTraceState {
  /** every model rung that answered inside this request, in order */
  servedModels: string[];
  /** the provider that answered each rung above, aligned by index ("" = unnamed) */
  servedProviders: string[];
  /** the metered door this request walks (set by the meter) — lets the bridge
      pick the workspace's own model rung without editing every route */
  operation: string | null;
  /** provider-REPORTED usage, summed over every answered call (null until one reports) */
  usage: ParsedUsage | null;
}

const aiTraceStorage = new AsyncLocalStorage<AiTraceState>();

/** Run a handler inside its own trace scope. The meter wraps every
    metered door with this; anything the bridge notes during the door's
    life lands on the returned state object. The state is created
    BEFORE the scope opens and handed back afterwards — the store is
    only alive inside the run, but the object outlives it, so the
    meter (and its after() callbacks) can always read the final truth. */
export async function runWithAiTrace<T>(
  fn: () => Promise<T>,
  operation?: string
): Promise<{ result: T; state: AiTraceState }> {
  const state: AiTraceState = { servedModels: [], servedProviders: [], operation: operation ?? null, usage: null };
  const result = await aiTraceStorage.run(state, fn);
  return { result, state };
}

/** The bridge calls this the moment a rung actually answered (an ok
    response), with the model name that served it. Safe to call from
    anywhere; outside a trace scope it is a quiet no-op. */
export function noteServedModel(
  model: string | null | undefined,
  provider?: string
): void {
  if (!model) return;
  const state = aiTraceStorage.getStore();
  if (!state) return;
  state.servedModels.push(model.slice(0, 80));
  state.servedProviders.push((provider ?? "").slice(0, 24));
}

/** The last model that answered inside the current request — the one
    that carried the visitor's final words. `null` when no sky answered
    (a refusal, a non-AI door) — honesty, never invention. */
export function getAiServedModel(): string | null {
  const state = aiTraceStorage.getStore();
  const last = state?.servedModels[state.servedModels.length - 1];
  return last ?? null;
}

/** Every rung that answered, in order — for the structured log. */
export function getAiServedModels(): string[] {
  return aiTraceStorage.getStore()?.servedModels ?? [];
}

/** The last model noted on a trace state (null when none). */
export function lastServedModelOf(state: AiTraceState | null): string | null {
  const last = state?.servedModels[state.servedModels.length - 1];
  return last ?? null;
}

/** The bridge calls this with the usage a provider REPORTED for one call.
    Several calls inside one request (retry, fallback rung) are summed:
    a refused rung that still billed tokens is real expense. A missing
    field stays null unless some call reported it. Quiet no-op outside a scope. */
export function noteProviderUsage(u: ParsedUsage | null): void {
  if (!u) return;
  const state = aiTraceStorage.getStore();
  if (!state) return;
  const add = (a: number | null, b: number | null) =>
    a === null && b === null ? null : (a ?? 0) + (b ?? 0);
  const cur = state.usage;
  state.usage = cur
    ? {
        inputTokens: add(cur.inputTokens, u.inputTokens),
        outputTokens: add(cur.outputTokens, u.outputTokens),
        cachedTokens: add(cur.cachedTokens, u.cachedTokens),
        reasoningTokens: add(cur.reasoningTokens, u.reasoningTokens),
      }
    : { ...u };
}

/** The provider that carried the final words ("" / null when unnamed) —
    the meter writes THIS on the usage row, so a Gemini answer is priced
    as Gemini and a Z.ai fallback as Z.ai, never by the configured default. */
export function lastServedProviderOf(state: AiTraceState | null): string | null {
  const last = state?.servedProviders[state.servedProviders.length - 1];
  return last ? last : null;
}

/** The metered door the current request walks (null outside a scope). */
export function currentAiOperation(): string | null {
  return aiTraceStorage.getStore()?.operation ?? null;
}
