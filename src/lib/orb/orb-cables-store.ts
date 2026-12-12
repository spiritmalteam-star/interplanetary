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
}

interface OrbCablesState {
  cables: Cable[];
  forReply: string | null;
  busy: boolean;
  pull: (a: PullArgs) => Promise<void>;
  close: (id: string) => void;
  clear: () => void;
}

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
  close: (id) => set({ cables: get().cables.filter((c) => c.id !== id) }),
  clear: () => set({ cables: [], forReply: null, busy: false }),
}));
