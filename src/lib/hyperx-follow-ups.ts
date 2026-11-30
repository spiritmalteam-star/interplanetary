/* ------------------------------------------------------------------ */
/*  THE FOLLOWING DOORS — three follow-up questions for a HyperX       */
/*  answer: one grown from the answer's own first crystal, the rest     */
/*  drawn from the discovery's well by a seed of the answer's words.    */
/*                                                                      */
/*  FREEZE FIX (P0): the old walk advanced a cursor by 1 + (seed % 3)   */
/*  around a well of six. A step of 3 only ever visits TWO distinct     */
/*  questions, so an answer with no crystal label (which needs three    */
/*  from the well) looped forever on the main thread — the browser      */
/*  froze the instant such an answer finished. The walk is now bounded  */
/*  and finishes with a plain scan, so it always ends with three        */
/*  distinct doors, and never runs more than a few dozen steps.         */
/* ------------------------------------------------------------------ */

export function pickFollowUps(
  crystals: { label?: string }[],
  seedText: string,
  well: readonly string[]
): string[] {
  const out: string[] = [];
  const label = crystals[0]?.label;
  if (label) out.push(`Unfold "${label}" — what stands beneath it?`);
  const n = well.length;
  if (n === 0) return out;
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) {
    seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  /* the house's own walk, kept so existing picks do not change — but
     bounded: it can visit at most n distinct doors, so 4n steps is
     more than any terminating walk ever needs */
  let cursor = seed % n;
  const step = 1 + (seed % 3);
  for (let guard = 0; out.length < 3 && guard < n * 4; guard++) {
    const pick = well[cursor % n];
    if (!out.includes(pick)) out.push(pick);
    cursor += step;
  }
  /* a walk that cycled short of three finishes with a plain scan */
  for (let k = 0; out.length < 3 && k < n; k++) {
    const pick = well[(seed + k) % n];
    if (!out.includes(pick)) out.push(pick);
  }
  return out.slice(0, 3);
}
