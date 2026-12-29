"use client";

/* WHAT THE HOUSE CAN DO RIGHT NOW (founder, 2026-12-26) — asked from /api/house: is the Mirror resting, can new things be created,
   are payments paused. One shared answer for the notice, the shop and the chat. */

import { create } from "zustand";

interface House {
  mirror: "open" | "busy" | "spent";
  makers: "open" | "resting";
  /** songs can still be made while the other makers rest */
  songs: "open" | "resting";
  paymentsPaused: boolean;
  /** free answers a guest may have today before signing in (0 = none, or not known yet) */
  guestFirst: number;
  loaded: boolean;
  load: (force?: boolean) => Promise<void>;
}

export const MIRROR_BUSY = "The Mirror is resting for a moment — many questions are arriving at once. Please ask again in a minute.";
export const MIRROR_SPENT = "The Mirror is resting for a while. Please come back a little later.";
export const MAKERS_REST_SONGS_OPEN = "Pictures, books and voice calls can't be created at the moment. Songs and writing with the Mirror still work.";
export const MAKERS_RESTING = "Songs, pictures, books and voice calls can't be created at the moment. Writing with the Mirror still works.";
export const PAYMENTS_PAUSED = "Payments are paused for now. Everything is open and free while you are signed in.";

let last = 0;
let inflight: Promise<void> | null = null;

export const useHouse = create<House>((set) => ({
  mirror: "open",
  makers: "open",
  songs: "resting", // spoken of only when the makers rest; never promised before the house has answered
  paymentsPaused: false,
  guestFirst: 0,
  loaded: false,
  load: async (force = false) => {
    if (inflight) return inflight;
    if (Date.now() - last < (force ? 5_000 : 45_000)) return;
    last = Date.now();
    inflight = (async () => {
      try {
        const r = await fetch("/api/house", { cache: "no-store" });
        if (!r.ok) return;
        const d = (await r.json()) as Partial<House>;
        set({
          mirror: d.mirror === "busy" || d.mirror === "spent" ? d.mirror : "open",
          makers: d.makers === "resting" ? "resting" : "open",
          songs: d.songs === "resting" ? "resting" : "open",
          paymentsPaused: d.paymentsPaused === true,
          guestFirst: typeof d.guestFirst === "number" ? d.guestFirst : 0,
          loaded: true,
        });
      } catch {
        /* offline: keep what we had */
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  },
}));
