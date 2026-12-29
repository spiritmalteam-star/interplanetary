/* THE HOUSE'S SIGNALS — pure rules (founder, 2026-12-26): when the makers' credit is spent, and when the Mirror is overloaded.
   No database here, so it can be tested alone. */

export type Sky = "gemini" | "zai";
export type SignalKind = "spent" | "busy";
export interface Signal { kind: SignalKind; at: number }
export interface HouseSignals { makers: Signal | null; mirror: Signal | null; lead?: Signal | null }

/** the makers stay marked until one answers again (or this long, so a lost "answered" never closes them for good) */
export const MAKERS_REST_MS = 6 * 60 * 60_000;
/** an overloaded Mirror is said to rest for this long after the last refusal */
export const MIRROR_BUSY_MS = 90_000;
export const MIRROR_SPENT_MS = 10 * 60_000;

/** THE CLOSED DOORS (founder, 2026-12-29: "make them both faster"): a voice whose credit is spent is knocked on once in this long, by one
    server for all of them; every other answer goes straight to the one that writes */
export const KNOCK_AGAIN_MS = 10 * 60_000;
export const closedDoor = (s: Signal | null | undefined, now = Date.now()): boolean => s?.kind === "spent" && now - s.at < KNOCK_AGAIN_MS;

/** what a refused call says about its sky; null when it says nothing lasting (a bad request, a safety block, a plain per-minute limit) */
export function signalFrom(sky: Sky, message: string): SignalKind | null {
  /* our own daily budget said no: the provider is well, and tomorrow (or a higher limit) opens it at once */
  if (message.includes("house budget reached")) return null;
  if (/prepayment|credits? (?:are|is) depleted|insufficient balance|no resource package|\b1113\b|\b402\b/i.test(message)) return "spent";
  if (sky === "zai" && /\b429\b|\b503\b|\b1302\b|\b1305\b|too many requests|overloaded|concurrency/i.test(message)) return "busy";
  return null;
}

export function restingNow(s: HouseSignals, now = Date.now()): { makers: boolean; mirror: SignalKind | null } {
  const makers = !!s.makers && now - s.makers.at < MAKERS_REST_MS;
  const m = s.mirror;
  const mirror = m && now - m.at < (m.kind === "spent" ? MIRROR_SPENT_MS : MIRROR_BUSY_MS) ? m.kind : null;
  return { makers, mirror };
}

/** a stored row read back safely */
export function readSignal(v: unknown): Signal | null {
  const r = v as { kind?: unknown; at?: unknown } | null;
  if (!r || typeof r !== "object" || typeof r.at !== "number") return null;
  return r.kind === "spent" || r.kind === "busy" ? { kind: r.kind, at: r.at } : null;
}
