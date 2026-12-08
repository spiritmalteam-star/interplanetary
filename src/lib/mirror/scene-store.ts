"use client";

import { useEffect, useId, useMemo } from "react";
import { create } from "zustand";

/* THE WORKPLACE'S OWN SKY — live pictures for a crystal's fragments.

   A fragment normally wears the kit's own decorative scene. A workplace whose
   fragments stand for something that has a real picture (a civilization's
   world, a record's cover) may publish that picture here: the fragment then
   shows it instead. A scene is only ever a real image the workplace holds —
   a workplace with nothing to show publishes nothing and the kit's own scene
   stays. "main" is the working plate's own background. */

type Owned = Record<string, Record<string, string>>; /* owner → { toolId | "main" → url } */

interface State {
  byKit: Record<string, Owned>;
  set: (kit: string, owner: string, scenes: Record<string, string> | null) => void;
}

export const useSceneStore = create<State>((set) => ({
  byKit: {},
  set: (kit, owner, scenes) =>
    set((s) => {
      const mine = { ...(s.byKit[kit] ?? {}) };
      if (scenes && Object.keys(scenes).length) mine[owner] = scenes;
      else delete mine[owner];
      const next = { ...s.byKit };
      if (Object.keys(mine).length) next[kit] = mine;
      else delete next[kit];
      return { byKit: next };
    }),
}));

/** the pictures a workplace currently publishes, merged across its parts */
export function usePublishedScenes(kit: string | undefined): Record<string, string> | undefined {
  const owned = useSceneStore((s) => (kit ? s.byKit[kit] : undefined));
  return useMemo(() => (owned ? Object.assign({}, ...Object.values(owned)) : undefined), [owned]);
}

/** a workplace publishes its live pictures while it stands (an empty map retracts them) */
export function usePublishScenes(kit: string, scenes: Record<string, string | null | undefined>) {
  const owner = useId();
  const clean = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(scenes)) if (v) out[k] = v;
    return out;
  }, [scenes]);
  const sig = JSON.stringify(clean);
  useEffect(() => {
    useSceneStore.getState().set(kit, owner, JSON.parse(sig));
    return () => useSceneStore.getState().set(kit, owner, null);
  }, [kit, owner, sig]);
}
