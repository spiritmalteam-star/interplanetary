"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { create } from "zustand";

/* THE WORKPLACE'S OWN HANDS — the real actions a workspace can do, published for
   the crystal's fragments to use. A fragment is only ever a way to reach something
   the workplace really does: the workspace registers each action while it is open
   (with its live handler), the crystal shows a fragment only for an action that is
   registered, and a tap calls that same handler. No registered action, no fragment;
   nothing is simulated. */

export interface WorkspaceAction {
  run: () => void;
  /** cannot be used right now (e.g. nothing to copy yet) — the fragment stays, dimmed and announced */
  disabled?: boolean;
  /** working right now (a job, a narration) */
  busy?: boolean;
  /** a toggle that is on (e.g. listening) */
  active?: boolean;
}

type Owned = Record<string, Record<string, WorkspaceAction>>; /* owner → its actions */

interface State {
  /* several parts of one workspace (e.g. the composer and the player) each publish their own hands */
  byKit: Record<string, Owned>;
  set: (kit: string, owner: string, actions: Record<string, WorkspaceAction> | null) => void;
}

export const useWorkspaceActions = create<State>((set) => ({
  byKit: {},
  set: (kit, owner, actions) =>
    set((s) => {
      const mine = { ...(s.byKit[kit] ?? {}) };
      if (actions && Object.keys(actions).length) mine[owner] = actions;
      else delete mine[owner];
      const next = { ...s.byKit };
      if (Object.keys(mine).length) next[kit] = mine;
      else delete next[kit];
      return { byKit: next };
    }),
}));

/** every action currently published for a workplace, from all of its parts */
export function usePublished(kit: string | undefined): Record<string, WorkspaceAction> | undefined {
  const owned = useWorkspaceActions((s) => (kit ? s.byKit[kit] : undefined));
  return useMemo(() => (owned ? Object.assign({}, ...Object.values(owned)) : undefined), [owned]);
}

/** A workspace calls this with its real handlers (null/undefined = not available). The registry is
    refreshed only when the set of available actions or their states change; `run` always calls the
    newest handler, so re-rendering never re-registers. */
export function usePublishActions(kit: string, actions: Record<string, (WorkspaceAction | null | undefined)>) {
  const owner = useId();
  const ref = useRef(actions);
  ref.current = actions;
  const sig = Object.entries(actions)
    .map(([id, a]) => (a ? `${id}:${a.disabled ? 1 : 0}${a.busy ? 1 : 0}${a.active ? 1 : 0}` : ""))
    .join("|");
  useEffect(() => {
    const out: Record<string, WorkspaceAction> = {};
    for (const [id, a] of Object.entries(ref.current)) {
      if (!a) continue;
      out[id] = { run: () => ref.current[id]?.run(), disabled: a.disabled, busy: a.busy, active: a.active };
    }
    useWorkspaceActions.getState().set(kit, owner, out);
    return () => useWorkspaceActions.getState().set(kit, owner, null);
  }, [kit, owner, sig]);
}
