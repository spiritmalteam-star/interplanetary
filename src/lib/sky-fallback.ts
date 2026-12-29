/* ------------------------------------------------------------------ */
/*  THE SECOND SKY FOR STREAMS (founder, 24 Dec 2026) — "use Z.ai,     */
/*  my Gemini ran out". The one-breath answers always fell to Z.ai     */
/*  when Gemini refused; the streamed ones never did, so HealX and     */
/*  every other streaming world went quiet. Pure, no I/O, testable.    */
/* ------------------------------------------------------------------ */

/** how long the first sky may take to open its stream before the second one answers */
export const STREAM_OPEN_MS = 12_000;
/** a spent quota: the first sky rests, so the next visitors do not each wait for the same refusal */
export const LIMIT_REST_MS = 180_000;

export function isLimitRefusal(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  /* our own daily budget said no: the provider is well and is asked again at once */
  if (msg.includes("house budget reached")) return false;
  return /\b429\b|\b402\b|credits? (?:are|is) depleted|too many requests|rate.?limit|quota|resource.?exhausted/i.test(msg);
}

export interface SkyRest {
  until: number;
}

const SLOW = Symbol("slow-open");

/**
 * Opens the first sky's stream; when it refuses, or is too slow to open, the second sky's stream answers.
 * Only the OPENING falls over: once words flow, nothing is retried. If both fail, the second sky's error is thrown.
 */
export async function openStreamWithFallback(
  first: () => Promise<Response>,
  second: () => Promise<Response>,
  rest: SkyRest,
  opts: { openMs?: number; restMs?: number; now?: () => number; isAbort?: (e: unknown) => boolean } = {}
): Promise<Response> {
  const now = opts.now ?? Date.now;
  if (now() < rest.until) return second();
  const opening = first();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let refusal: unknown;
  try {
    const res = await Promise.race([
      opening,
      new Promise<typeof SLOW>((resolve) => {
        timer = setTimeout(() => resolve(SLOW), opts.openMs ?? STREAM_OPEN_MS);
      }),
    ]);
    if (res !== SLOW) {
      if (res.ok && res.body) return res;
      refusal = new Error(`stream ${res.status}`);
    } else {
      /* no longer waited for: a late stream is closed unread, a late limit still sets the rest */
      opening.then(
        (late) => void late.body?.cancel().catch(() => undefined),
        (err) => {
          if (isLimitRefusal(err)) rest.until = now() + (opts.restMs ?? LIMIT_REST_MS);
        }
      );
    }
  } catch (err) {
    if (opts.isAbort?.(err)) throw err;
    refusal = err;
  } finally {
    clearTimeout(timer);
  }
  if (refusal && isLimitRefusal(refusal)) rest.until = now() + (opts.restMs ?? LIMIT_REST_MS);
  console.warn("[zai] the first sky did not open its stream - the second sky answers");
  return second();
}
