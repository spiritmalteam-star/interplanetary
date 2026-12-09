/* ------------------------------------------------------------------ */
/*  THE SIGIL — every gatherer wears one. A small woven seal,          */
/*  deterministic from the gatherer's own key and their avatar seed:   */
/*  the same hand always draws the same sigil, with no storage and     */
/*  no network. Pure functions — safe on the server and the client.    */
/* ------------------------------------------------------------------ */

export function sigilHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A stable pseudo-random float in [0,1) from the sigil's material. */
function sigilRand(key: string, seed: number, n: number): number {
  return (sigilHash(`${key}:${seed}:${n}`) % 10000) / 10000;
}

/** The curved strands the sigil is woven from (SVG path data, 32×32). */
export function sigilPaths(key: string, seed: number): string[] {
  const lines: string[] = [];
  const count = 3 + Math.floor(sigilRand(key, seed, 1) * 3);
  for (let i = 0; i < count; i++) {
    const a = Math.floor(sigilRand(key, seed, i * 3 + 2) * 360);
    const b = Math.floor(sigilRand(key, seed, i * 3 + 3) * 360);
    const r = 7 + sigilRand(key, seed, i * 3 + 4) * 8;
    const rad = (d: number) => (d * Math.PI) / 180;
    const x1 = 16 + r * Math.cos(rad(a));
    const y1 = 16 + r * Math.sin(rad(a));
    const cx = 16 + r * 1.45 * Math.cos(rad((a + b) / 2));
    const cy = 16 + r * 1.45 * Math.sin(rad((a + b) / 2));
    const x2 = 16 + r * Math.cos(rad(b));
    const y2 = 16 + r * Math.sin(rad(b));
    lines.push(`M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`);
  }
  return lines;
}

/** The sigil's own hue pair — two hues in degrees, stable per key. */
export function sigilHues(key: string, seed: number): [number, number] {
  const h1 = sigilRand(key, seed, 99) * 360;
  return [Math.floor(h1), Math.floor((h1 + 40 + sigilRand(key, seed, 98) * 80) % 360)];
}
