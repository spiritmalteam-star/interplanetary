/* THE FREE TRIES (founder, 2026-12-30: "open all categories with limited usage … 3 requests on each … the central Mirror and healing up
   to 10 a day, and no narrator or image generator … then they purchase to continue"). Pure rules, tested alone.
   · The central Mirror and HealX: N answers a day. Every other Mirror, and the Aether's songs: N tries in all.
   · Whoever's plan opens a Mirror is never counted here; the narrator, the voice line and the pictures open with a plan. */

import { isOrbScope } from "../orb/orb-profile.ts";

export type TasteConfig = { tasteDaily: number; tasteEach: number; resetTimeZone: string };
export type TasteRule = { category: string; limit: number; daily: boolean };

/** the Mirrors that answer every day */
const DAILY = new Set(["mirror", "healx"]);
const ALIAS: Record<string, string> = { healing: "healx", quantum: "particlex" };

/** one name for each Mirror, so an alias never opens a second set of tries; an unknown name is the central Mirror.
    On the central Mirror's own door "interplanetary" is her everyday name; on the scopes' door it is the Interplanetary Mirror. */
export function tasteCategory(name: string | null | undefined, centralDoor = false): string {
  const raw = (name ?? "").toLowerCase();
  const k = ALIAS[raw] ?? raw;
  if (centralDoor && k === "interplanetary") return "mirror";
  return k === "hyperx" || k === "aether-song" || isOrbScope(k) ? k : "mirror";
}

export function tasteRule(category: string, conf: Pick<TasteConfig, "tasteDaily" | "tasteEach">): TasteRule {
  const daily = DAILY.has(category);
  return { category, daily, limit: daily ? conf.tasteDaily : conf.tasteEach };
}

/** the older engines' own doors, each counted with its Mirror */
const ENGINE_CATEGORY: Record<string, string> = {
  communion: "mirror", mirror_os: "mirror", poem: "mirror", forge: "mirror", suggestion_bud: "mirror",
  remedy: "healx", manifest: "manifest", invent_tool: "invent", particlex: "particlex", evolve_med: "evolvemed",
  akashic: "akashic", akashic_chat: "akashic", artx: "artx", codex_chat: "interplanetary", dream_book: "book", light_codes: "aether-song",
};
export const engineCategory = (operation: string): string | null => ENGINE_CATEGORY[operation] ?? null;

/** made only with a plan: the narrator and every picture */
export const PLAN_ONLY: Record<string, string> = {
  tts: "The narrator opens with a membership. You can go on reading.",
  illustrate: "Pictures open with a membership.",
  visualize: "Pictures open with a membership.",
};

export const TASTE_SPENT_ONCE = "Your free tries here are complete. A membership continues the journey.";
export const TASTE_SPENT_TODAY = "Today's free answers here are used. They return tomorrow, or a membership continues the journey.";
