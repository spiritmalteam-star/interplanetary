/* THE LAST THING THAT HAPPENED (founder, 2026-12-28: "why people leave") — one word kept in this page's memory and sent once, with
   the anonymous performance beacon, when the page is left. No words of the visitor, no account, no path, nothing stored for it. */

export const LAST_STEPS = ["looked", "door", "joined", "waiting", "answered", "refused"] as const;
export type LastStep = (typeof LAST_STEPS)[number];

let last: LastStep = "looked";

export const lastStep = (): LastStep => last;
export function markStep(step: LastStep): void {
  last = step;
}
/** the sign-in room was passed (a signed-in visitor simply arriving stays "looked") */
export function markJoined(): void {
  if (last === "door") last = "joined";
}

/** the doors where a visitor asked for something and waits for it (not suggestions, settings or lists the page loads by itself) */
const ASKS = /^\/api\/(transmission|mirror-scope|mirror-os|codex-chat|visualize|dream-book|manifest|music\/generate|evolve-med|particlex|artx|akashic|light-codes\/generate)(\/|$)/;

export function isAsk(url: string, origin: string, method: string | undefined): boolean {
  if ((method ?? "GET").toUpperCase() !== "POST") return false;
  try {
    const u = new URL(url, origin);
    return u.origin === origin && ASKS.test(u.pathname);
  } catch {
    return false;
  }
}

/** what an answer's status means for the visitor; 401 opens the sign-in room, which marks itself */
export function stepAfter(status: number): LastStep | null {
  if (status === 401) return null;
  return status >= 200 && status < 300 ? "answered" : "refused";
}
