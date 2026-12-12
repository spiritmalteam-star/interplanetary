"use client";

/* A gentle hand on the profile: any part of the house may ask the profile to open at one of its places (after a PayPal return,
   the purse asks for "credits"). The profile takes the wish when it next stands open, then lets it go. */
import { create } from "zustand";

export const useProfileNav = create<{ want: string | null; note: string | null; ask: (section: string, note?: string | null) => void; take: () => void }>((set) => ({
  want: null,
  note: null,
  ask: (section, note = null) => set({ want: section, note }),
  take: () => set({ want: null }),
}));
