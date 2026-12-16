/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — LANDSCAPE AND STORY SHAPES (2026-12-16).           */
/*                                                                     */
/*  The ground a story stands on (terrain: dunes, meadows, rocky       */
/*  slopes), what rises far away (mountains, the moon or the sun) and  */
/*  the things stories are made of (trees and palms, rocks, fires,     */
/*  tents, houses, pyramids, obelisks, statues). Pure functions of the */
/*  object and the seed, like every other generator.                   */
/*                                                                     */
/*  Shape codes carried in the size (documented in the composer):      */
/*   tree  size [crown, height, form] form 1 broad · 2 conifer ·       */
/*         3 palm · 4 bare · 5 cypress                                 */
/*   figure size [w, h, pose] pose <1 standing · 1 seated ·            */
/*         2 kneeling · 3 arms raised · 4 with a staff                 */
/*   terrain size [width, relief, depth]; sand = dunes, foliage =      */
/*         meadow, stone = rocky; flat in the middle (12 m) where the   */
/*         story happens                                               */
/*   house: stone/wood = pitched roof, pearl/gold = flat roof,         */
/*         glass = a modern glass block                                */
/*   moon: pearl = the moon, gold = the sun low in the sky             */
/* ------------------------------------------------------------------ */

import { fbm3, noise3 } from "./rng.ts";

/* the height of a terrain at a point in its own frame (metres above its base), 0 outside */
export type TerrainVariant = "dunes" | "meadow" | "rocky" | "terraces" | "crater" | "glass" | "ice";

export function terrainLocalHeight(form: TerrainVariant, seed: number, w: number, relief: number, d: number, lx: number, lz: number): number {
  const hw = w / 2, hd = d / 2;
  if (Math.abs(lx) > hw || Math.abs(lz) > hd) return 0;
  const r = Math.hypot(lx, lz);
  const core = Math.min(1, Math.max(0, (r - 12) / 18)); // the story's ground stays nearly level
  const edge = Math.min(1, Math.min(hw - Math.abs(lx), hd - Math.abs(lz)) / Math.max(4, Math.min(hw, hd) * 0.18));
  const s = (seed % 997) * 0.37;
  let v: number;
  if (form === "dunes") {
    const ridge = 1 - Math.abs(2 * fbm3(lx * 0.035 + s, 1.3, lz * 0.07) - 1);
    v = Math.pow(ridge, 1.6) * 0.85 + fbm3(lx * 0.11, s, lz * 0.11) * 0.15;
  } else if (form === "rocky") {
    v = fbm3(lx * 0.07 + s, 2.1, lz * 0.07) * 0.75 + Math.pow(noise3(lx * 0.22, s, lz * 0.22), 3) * 0.5;
  } else if (form === "terraces") {
    // stepped fields, like a hillside cut into levels
    const raw = fbm3(lx * 0.04 + s, 0.9, lz * 0.04);
    v = Math.round(raw * 6) / 6;
  } else if (form === "crater") {
    // a ring wall around a bowl (the story's middle stays level)
    const R = Math.min(hw, hd) * 0.62;
    const rr = Math.hypot(lx, lz);
    v = Math.exp(-Math.pow((rr - R) / (R * 0.18), 2)) + 0.1 * fbm3(lx * 0.1, s, lz * 0.1);
  } else if (form === "glass" || form === "ice") {
    v = 0.25 * fbm3(lx * 0.02 + s, 1.1, lz * 0.02); // nearly a mirror
  } else {
    v = fbm3(lx * 0.045 + s, 0.7, lz * 0.045);
  }
  const base = 0.06 * relief * fbm3(lx * 0.3, s + 4, lz * 0.3); // a little unevenness even in the middle
  return relief * v * core * edge + base;
}

export const terrainForm = (material: string): TerrainVariant => (material === "stone" ? "rocky" : material === "foliage" ? "meadow" : "dunes");

/** the walkable effort a terrain costs the budget: near the visitor dense, far away sparse */
export function terrainLoad(w: number, d: number, px: number, pz: number, spawn: [number, number, number]): number {
  const C = 4;
  let load = 0;
  for (let x = -w / 2; x < w / 2; x += C) {
    for (let z = -d / 2; z < d / 2; z += C) {
      const dist = Math.hypot(px + x + C / 2 - spawn[0], pz + z + C / 2 - spawn[2]);
      const k = 1 + dist / 9;
      load += (C * C) / (k * k);
    }
  }
  return load;
}
