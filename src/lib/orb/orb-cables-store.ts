"use client";

/* THE CABLES NOW EXTENDED — the lines around the Orb belong to the Mirror's latest reply.
   When a reply finishes, the chamber asks /api/orb/cables once for it; the answer replaces the previous set. Closing a cable hides
   it until the next reply. A failed or slow call simply leaves the Orb without lines. */

import { create } from "zustand";
import { parseCable, type Cable } from "./cables";

interface PullArgs {
  replyId: string;
  question: string;
  answer: string;
  scope: string | null;
  language: string;
  /** what the chips say now — a swipe asks for different ones */
  avoid?: string[];
  /** nothing asked yet: suggestions grown from the scope's own field */
  fresh?: boolean;
}

interface OrbCablesState {
  cables: Cable[];
  forReply: string | null;
  busy: boolean;
  pull: (a: PullArgs) => Promise<void>;
  /** the orb was swiped: new suggestions in the same scope, different from those shown */
  turn: (a: Omit<PullArgs, "replyId" | "avoid">) => Promise<void>;
  close: (id: string) => void;
  clear: () => void;
}

let turns = 0;

export const useOrbCables = create<OrbCablesState>((set, get) => ({
  cables: [],
  forReply: null,
  busy: false,
  pull: async (a) => {
    if (get().forReply === a.replyId) return;
    set({ forReply: a.replyId, busy: true, cables: [] });
    try {
      const r = await fetch("/api/orb/cables", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(a),
      });
      const d = r.ok ? ((await r.json().catch(() => null)) as { cables?: unknown[] } | null) : null;
      /* a newer reply may have asked meanwhile: only the latest reply's lines are drawn */
      if (get().forReply !== a.replyId) return;
      const cables = (d?.cables ?? []).map(parseCable).filter((c): c is Cable => !!c);
      set({ cables, busy: false });
    } catch {
      if (get().forReply === a.replyId) set({ busy: false });
    }
  },
  turn: async (a) => {
    const avoid = get()
      .cables.flatMap((c) => (c.kind === "idea" ? c.points : c.kind === "suggest" ? c.questions : []))
      .slice(0, 8);
    turns += 1;
    await get().pull({ ...a, replyId: `turn-${turns}`, avoid, fresh: a.answer.length < 40 });
  },
  close: (id) => set({ cables: get().cables.filter((c) => c.id !== id) }),
  clear: () => set({ cables: [], forReply: null, busy: false }),
}));
