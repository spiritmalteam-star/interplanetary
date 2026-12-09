import { create } from "zustand";

/* THE LANDING BRIDGE — the landing chat keeps its conversation inside
   its own component. A workspace (the stage areas around that chat)
   needs to speak INTO that same conversation and read its answers back,
   so the chat publishes a read-only snapshot of its turns and one hand
   to speak with. There is one conversation: nothing here copies it,
   forks it or answers on its own. */

export interface BridgeTurn {
  q: string;
  a: string;
  loading: boolean;
  failed?: boolean;
  errMessage?: string;
}

interface LandingBridge {
  /** the landing scope the published thread belongs to */
  scope: string;
  turns: BridgeTurn[];
  busy: boolean;
  /** speak into the landing conversation (null until the chat is mounted) */
  speak: ((text: string) => void) | null;
  publish: (p: { scope: string; turns: BridgeTurn[]; busy: boolean }) => void;
  setSpeak: (fn: ((text: string) => void) | null) => void;
}

export const useLandingBridge = create<LandingBridge>((set) => ({
  scope: "",
  turns: [],
  busy: false,
  speak: null,
  publish: (p) => set(p),
  setSpeak: (speak) => set({ speak }),
}));
