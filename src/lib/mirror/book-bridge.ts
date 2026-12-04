import { create } from "zustand";

/* THE BOOK BRIDGE — the Book Waver's real hands, offered to the stage
   rail. The book engine registers only what it can truly do right now;
   a stage with no registered hand is shown as unavailable, never faked. */

export type BookStage = "premise" | "outline" | "chapters" | "continuity" | "read" | "export";

interface BookBridge {
  actions: Partial<Record<BookStage, () => void>>;
  set: (actions: Partial<Record<BookStage, () => void>>) => void;
  clear: () => void;
}

export const useBookBridge = create<BookBridge>((set) => ({
  actions: {},
  set: (actions) => set({ actions }),
  clear: () => set({ actions: {} }),
}));
