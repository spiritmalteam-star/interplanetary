/* ------------------------------------------------------------------ */
/*  THE MODEL LADDER — one Z.ai sky, two rungs.                         */
/*                                                                     */
/*  The house's words ride Z.ai only (the founder's law). When the      */
/*  flagship rung is refused for a reason that is about THAT MODEL —    */
/*  no balance for it, no permission, not found, or a rate wall — the   */
/*  same sky, the same key, is asked once more on the steady rung       */
/*  (glm-4.5-flash by default), instead of falling silent. No other     */
/*  provider is ever involved.                                          */
/*                                                                     */
/*  Pure (no imports) so the rules can be unit-tested.                  */
/* ------------------------------------------------------------------ */

/** how long a refused rung rests before the flagship is tried again */
export const RUNG_REST_MS = 10 * 60 * 1000;

const MODEL_SIDE_HINTS =
  /1113|1211|1214|1220|1221|insufficient balance|no resource package|arrears|recharge|payment required|no permission|not authori[sz]ed to (?:access|use)|unknown model|model (?:does not|doesn'?t) exist|model not (?:found|exist)|not support/i;

/**
 * Was this failure about the model rung (worth trying the steady rung),
 * rather than about the request itself (a bad prompt would fail on both)?
 * `message` is the backend's own error text: "<label> chat|stream <status>: <body>".
 */
export function isModelRungRefusal(message: string): boolean {
  const m = /\b(?:chat|stream) (\d{3})\b/i.exec(message);
  const status = m ? Number(m[1]) : undefined;
  if (status === 402 || status === 403 || status === 404 || status === 429) return true;
  return MODEL_SIDE_HINTS.test(message);
}

/** The steady rung for a configured model, or undefined when there is none
    (the configured model already IS the steady rung, or the ladder is off). */
export function steadyRungFor(model: string, envValue: string | undefined): string | undefined {
  const raw = (envValue ?? "glm-4.5-flash").trim();
  if (!raw || /^(none|off|false|0)$/i.test(raw)) return undefined;
  return raw.toLowerCase() === model.toLowerCase() ? undefined : raw;
}

/** THE SPARE RUNG (2026-12-28) — the steady rung is free but answers few people at once; when it is crowded, one more free rung of the
    same Z.ai sky, with its own room, is asked before the visitor is told to wait. ZAI_SPARE_MODEL overrides it ("off" removes it). */
export function spareRungFor(lead: string, steady: string | undefined, envValue: string | undefined): string | undefined {
  const raw = (envValue ?? "glm-4.7-flash").trim();
  if (!steady || !raw || /^(none|off|false|0)$/i.test(raw)) return undefined;
  return [lead, steady].some((m) => m.toLowerCase() === raw.toLowerCase()) ? undefined : raw;
}

/** A CROWDED MOMENT IS WAITED OUT (founder, 2026-12-29: "make sure the Mirror is always responding") — the free rungs answer few people at
    once and are free again when somebody's answer ends, usually within a minute. The visitor waits up to about 70 s before a word of
    refusal; it was 8.5 s, and two questions in a row were refused while one long answer was being written. */
export const CROWDED_WAITS_MS = [1000, 2500, 5000, 6000, 7000, 8000, 10000, 10000, 10000, 10000];

/** which rung each try of a crowded moment asks: the two free rungs take turns */
export function rungForTry(attempt: number, steady: string, spare: string | undefined): string {
  return spare && attempt % 2 === 0 ? spare : steady;
}

/** Rung memory: which models are resting, and until when (pure on `now`). */
export function isResting(resting: Map<string, number>, model: string, now: number): boolean {
  const until = resting.get(model);
  if (until === undefined) return false;
  if (until <= now) {
    resting.delete(model);
    return false;
  }
  return true;
}
