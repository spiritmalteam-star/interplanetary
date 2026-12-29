import { AsyncLocalStorage } from "node:async_hooks";
import type { Channel } from "./ledger.ts";

/* WHO IS SPENDING — the door a request walked through, carried beside it so that the provider calls deep inside can be written to the
   right category. Names and our own ids only: never a word a visitor wrote. */
export interface SpendWho { operation: string; category: string; channel: Channel; userId: string | null; requestId: string | null }

const store = new AsyncLocalStorage<SpendWho>();

const CATEGORY: Record<string, string> = {
  transmission: "mirror", chat: "mirror", mirror_scope: "mirror", mirror_os: "mirror", mirror_entity: "mirror", mirror_quote: "mirror", suggestion_bud: "mirror",
  orb_cables: "orb", orb_branches: "orb", orb_grow: "orb", akashic: "akashic", akashic_chat: "akashic", timelines_compose: "akashic", timelines_photo: "akashic",
  dream_book: "book", dream_book_cover: "book", particlex_novel: "book", manifest: "manifest", forge: "invent", invent_tool: "invent", invent_sketch: "invent", tool_analysis: "invent",
  light_codes: "aether", light_codes_idea: "aether", music: "aether", artx: "artx", poem: "artx", particlex: "particlex", evolve_med: "healx", remedy: "healx", communion: "mirror",
  codex_chat: "codex", generate_study: "healx", tts: "voice", asr: "voice", live_voice: "voice", tts_preview: "voice", illustrate: "pictures", visualize: "pictures", visual_scene: "pictures",
  studio_paint: "studio", video_plan: "studio", video_clip: "studio", admin_guide: "founder",
};
export const categoryFor = (operation: string): string => (operation.startsWith("v1_") || operation.startsWith("mcp_") ? "bridgex" : CATEGORY[operation] ?? "other");

const shape = (w: Partial<SpendWho> & { operation: string }): SpendWho => ({ operation: w.operation, category: w.category ?? categoryFor(w.operation), channel: w.channel ?? "web", userId: w.userId ?? null, requestId: w.requestId ?? null });

export const runSpending = <T>(who: Partial<SpendWho> & { operation: string }, fn: () => T): T => store.run(shape(who), fn);

/** for a door without a meter: names the rest of this request. Who asked and through which channel stays as it was. */
export function spendingAs(operation: string, userId?: string | null): void {
  const was = store.getStore();
  store.enterWith(shape({ operation, userId: userId ?? was?.userId, channel: was?.channel, requestId: was?.requestId }));
}

/* one world, several names */
const WORLD: Record<string, string> = { interplanetary: "mirror", absolute: "mirror", omni: "mirror", quantum: "particlex", evolvemed: "healx", healing: "healx", forge: "invent", manifesting: "manifest", observatory: "mirror" };

/** a door that serves many worlds says which one this is */
export function spendingIn(category: string | null | undefined): void {
  const w = store.getStore();
  if (w && category && /^[a-z_]{2,24}$/.test(category)) w.category = WORLD[category] ?? category;
}

export const whoSpends = (): SpendWho => store.getStore() ?? shape({ operation: "unnamed" });
