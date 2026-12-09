import { FRAGMENT_KIT, type KitId } from "./crystal-kit";

/* Which workplaces wear the assembled crystal. A kit joins this list only
   after its geometry has passed the full verification (docs/crystal-mechanism.md):
   real taps, eight widths, long transmissions, keyboard, touch scroll, 44px
   targets. Every other workplace keeps its restored interior untouched. */
export const CRYSTAL_READY: readonly KitId[] = ["hyperx", "quantum", "akashic", "books", "aether-music", "interplanetary", "invent", "indream", "manifest"];

export function wornKit(fragmentId: string | null | undefined): KitId | undefined {
  const k = fragmentId ? FRAGMENT_KIT[fragmentId] : undefined;
  return k && CRYSTAL_READY.includes(k) ? k : undefined;
}
