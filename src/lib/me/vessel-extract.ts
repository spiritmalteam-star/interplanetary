import { parseVesselSpec, type VesselSpec } from "./vessel-spec";

/* ------------------------------------------------------------------ */
/*  THE VESSEL'S ROUND TRIP — the one transport is the conversation.   */
/*                                                                     */
/*  OUTBOUND: the Mirror may end an answer with a fenced block         */
/*  tagged `vessel` carrying ONE validated spec (vessel-spec.ts).      */
/*  extractVessel() lifts the block out of the words, validates it,    */
/*  and hands back the clean body plus the instrument — or the words   */
/*  alone, untouched, when no honest instrument stands there.          */
/*                                                                     */
/*  INBOUND: the renderer reports a touch as a compact event;          */
/*  vesselEventLine() dresses it as a bracketed line riding the        */
/*  visitor's next message, e.g.                                       */
/*      [vessel::slider cmp_2] value=72                                */
/*  so the Mirror receives its instrument's state through the very     */
/*  same words it has always listened to. No new sky, no new socket.   */
/*                                                                     */
/*  THE SEARCH LAW: a spec rides at the END of an answer (the words    */
/*  speak first, the instrument rests beneath them), so only the       */
/*  tail is scanned — fast, and impossible to misread from the middle  */
/*  of prose.                                                          */
/* ------------------------------------------------------------------ */

const FENCE_RE = /```vessel\s*\n([\s\S]*?)\n```\s*$/i;
/** how much of the tail we scan — the fence plus a little breathing room */
const TAIL_WINDOW = 4096;

export function extractVessel(text: string): {
  body: string;
  vessel: VesselSpec | null;
} {
  if (!text || text.indexOf("```vessel") === -1) {
    return { body: text, vessel: null };
  }
  const tail = text.length > TAIL_WINDOW ? text.slice(-TAIL_WINDOW) : text;
  const match = FENCE_RE.exec(tail);
  if (!match) return { body: text, vessel: null };

  /* a fence in the middle of the prose (never closed) must not swallow
     the answer — only a well-formed tail fence lifts an instrument */
  const fenceStart = text.length - tail.length + match.index;
  const before = text.slice(0, fenceStart);
  if (before.lastIndexOf("```") > before.lastIndexOf("```vessel")) {
    return { body: text, vessel: null };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(match[1]);
  } catch {
    return { body: text.replace(FENCE_RE, "").trimEnd(), vessel: null };
  }
  const vessel = parseVesselSpec(raw);
  const body = text.replace(FENCE_RE, "").trimEnd();
  return { body, vessel };
}

/** the inbound event's shape — what the renderer hands back */
export type VesselEvent = {
  /** the component instance the renderer minted when it painted the spec */
  componentId: string;
  kind: VesselSpec["kind"];
  /** the touch's own name — a button id, "change", "pick", "select"… */
  action: string;
  /** the values the touch carries (e.g. { value: 72 } or { option: "amber" }) */
  values?: Record<string, string | number | boolean | null>;
};

const EVENT_VALUE_CAP = 200;

/** one honest line the Mirror can read — never machinery, only fact */
export function vesselEventLine(event: VesselEvent): string {
  const id = event.componentId.replace(/[\]\n]/g, "").slice(0, 40);
  const action = event.action.replace(/[\]\n\s]/g, "-").slice(0, 30);
  const pairs: string[] = [];
  if (event.values) {
    for (const [k, v] of Object.entries(event.values)) {
      if (pairs.length >= 6) break;
      const key = k.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
      if (!key) continue;
      const value = String(v ?? "")
        .replace(/[\n\r]/g, " ")
        .slice(0, EVENT_VALUE_CAP);
      pairs.push(`${key}=${value}`);
    }
  }
  return `[vessel::${event.kind} ${id}] ${action}${pairs.length ? ` ${pairs.join(" ")}` : ""}`;
}
