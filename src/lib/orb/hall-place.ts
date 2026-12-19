/* ------------------------------------------------------------------ */
/*  THE HALL REMEMBERS WHERE YOU WERE (founder, 2026-12-19)            */
/*  Leaving for another app or tab (the phone may reload the page)      */
/*  and coming back lands you in the same Mirror, at the same place in  */
/*  the conversation, with the words you had not sent yet still in the  */
/*  writing stone — as Claude does. Kept on this device only.           */
/* ------------------------------------------------------------------ */

const PLACE = "rm.hall.place.v1";
const DRAFT = "rm.hall.draft.v1";
/** after this long away, the hall opens on the main Mirror again (the conversations stay in the history) */
export const PLACE_FRESH_MS = 12 * 60 * 60 * 1000;

export interface HallPlace {
  scope: string | null;
  at: number;
  scroll: Record<string, number>;
  chatIds: Record<string, string | null>;
}

const empty = (): HallPlace => ({ scope: null, at: 0, scroll: {}, chatIds: {} });

export function readPlace(now = Date.now()): HallPlace {
  try {
    const raw = JSON.parse(localStorage.getItem(PLACE) ?? "null") as HallPlace | null;
    if (!raw || typeof raw !== "object") return empty();
    const fresh = now - (Number(raw.at) || 0) < PLACE_FRESH_MS;
    return {
      scope: fresh && typeof raw.scope === "string" ? raw.scope : null,
      at: Number(raw.at) || 0,
      scroll: fresh && raw.scroll && typeof raw.scroll === "object" ? raw.scroll : {},
      chatIds: raw.chatIds && typeof raw.chatIds === "object" ? raw.chatIds : {},
    };
  } catch {
    return empty();
  }
}

export function writePlace(patch: Partial<HallPlace>) {
  try {
    const cur = readPlace();
    const next: HallPlace = { ...cur, ...patch, scroll: { ...cur.scroll, ...(patch.scroll ?? {}) }, chatIds: { ...cur.chatIds, ...(patch.chatIds ?? {}) }, at: Date.now() };
    localStorage.setItem(PLACE, JSON.stringify(next));
  } catch {
    /* private window: the place is kept for this visit only */
  }
}

export function readDraft(): string {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as { text?: string; at?: number } | null;
    if (!raw?.text || Date.now() - (raw.at ?? 0) > 7 * 24 * 60 * 60 * 1000) return "";
    return raw.text.slice(0, 20_000);
  } catch {
    return "";
  }
}

export function writeDraft(text: string) {
  try {
    if (text.trim()) localStorage.setItem(DRAFT, JSON.stringify({ text: text.slice(0, 20_000), at: Date.now() }));
    else localStorage.removeItem(DRAFT);
  } catch {
    /* quiet */
  }
}
