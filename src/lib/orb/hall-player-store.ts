"use client";

/* THE HOUSE PLAYER (founder, 2026-12-13): "Music" in the hall's settings opens it. It never plays by itself — nothing sounds
   when the visitor enters reflectme.space; music starts only when the visitor presses play. */

import { create } from "zustand";

export const useHallPlayer = create<{ open: boolean; setOpen: (v: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
