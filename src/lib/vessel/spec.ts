/* ------------------------------------------------------------------ */
/*  THE VESSEL — one canonical, versioned interaction specification.    */
/*  M.E. (any provider) describes an instrument as DATA; this module   */
/*  is the only door. Unknown kinds, oversize payloads, bad numbers and */
/*  unsafe strings are dropped — nothing generated is ever executed.   */
/*  Pure, no I/O, safe on server and client.                           */
/*                                                                     */
/*  RECONCILIATION (ZAI-38, owner directive §2): this is the ONE spec   */
/*  — Claude's validated eight instruments (PR #44) united with Z.ai's */
/*  twelve-kind grammar (ZAI-37) into a single registry. The four      */
/*  added kinds (diagram, field, meter, canvas) are validated here in  */
/*  the same style and rendered by the same VesselRenderer. The        */
/*  competing src/lib/me/vessel-* grammar is retired — there is one    */
/*  grammar, one extraction, one event contract, one renderer.         */
/*                                                                     */
/*  THE THREE LAWS OF THE GRAMMAR:                                      */
/*  1. VERSIONED — VESSEL_SPEC_VERSION stamps the whole contract; a    */
/*     spec may carry "v": 1 for its own bookkeeping (ignored here).   */
/*  2. BOUNDED — every collection is capped; every string is capped;   */
/*     an instrument that cannot be trusted is an instrument refused.  */
/*  3. HONEST — unknown kinds and malformed props never crash the      */
/*     vessel; validateSpec returns null and the words stand alone.    */
/* ------------------------------------------------------------------ */

/** The version of this contract — spec shapes, extraction and events. */
export const VESSEL_SPEC_VERSION = "1.0.0";

export const VESSEL_KINDS = [
  "slider",
  "actions",
  "expandable",
  "cards",
  "tree",
  "palette",
  "timeline",
  "compare",
  "diagram",
  "field",
  "meter",
  "canvas",
] as const;
export type VesselKind = (typeof VESSEL_KINDS)[number];

export interface SliderItem { id: string; label: string; min: number; max: number; step: number; value: number; unit?: string }
export interface ActionItem { id: string; label: string; prompt: string; manner?: "hint" | "create" | "explore" | "turn" }
export interface ExpandItem { id: string; title: string; body: string }
export interface CardItem { id: string; title: string; body?: string; accent?: string }
export interface TreeNode { id: string; label: string; note?: string; children?: TreeNode[] }
export interface TimelineItem { id: string; label: string; when?: string; body?: string }
export interface CompareColumn { id: string; title: string; rows: string[] }
export interface DiagramNode { id: string; label: string; x: number; y: number }
export interface DiagramEdge { from: string; to: string; label?: string }
export interface FieldItem { id: string; label: string; kind: "text" | "number" | "choice"; value?: string | number; options?: string[] }
export interface CanvasElement { id: string; type: "rect" | "circle" | "line" | "text"; x: number; y: number; w?: number; h?: number; r?: number; fill?: string; text?: string; opacity?: number }

export type VesselSpec =
  | { kind: "slider"; title?: string; items: SliderItem[] }
  | { kind: "actions"; title?: string; items: ActionItem[] }
  | { kind: "expandable"; title?: string; items: ExpandItem[] }
  | { kind: "cards"; title?: string; items: CardItem[] }
  | { kind: "tree"; title?: string; root: TreeNode }
  | { kind: "palette"; title?: string; colors: { id: string; name: string; hex: string }[] }
  | { kind: "timeline"; title?: string; items: TimelineItem[] }
  | { kind: "compare"; title?: string; columns: CompareColumn[] }
  | { kind: "diagram"; title?: string; nodes: DiagramNode[]; edges: DiagramEdge[] }
  | { kind: "field"; title?: string; fields: FieldItem[] }
  | { kind: "meter"; title?: string; label: string; value: number; max: number; tone?: "calm" | "alive" | "deep" }
  | { kind: "canvas"; title?: string; width: number; height: number; background?: string; elements: CanvasElement[] };

export const LIMITS = {
  items: 12,
  text: 280,
  body: 900,
  depth: 4,
  nodes: 48,
  specBytes: 16_000,
  perMessage: 5,
  diagramNodes: 24,
  diagramEdges: 32,
  fieldFields: 6,
  fieldOptions: 6,
  canvasElements: 48,
  canvasSide: 1200,
  eventPairs: 6,
  eventValue: 200,
  eventComponent: 40,
  perMessageEvents: 6,
} as const;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/* strings: trimmed, bounded, control characters and angle brackets removed */
export function cleanText(v: unknown, max: number = LIMITS.text): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, "").trim();
  if (!s) return null;
  return s.slice(0, max);
}

function cleanId(v: unknown, fallback: string): string {
  const s = typeof v === "string" ? v.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) : "";
  return s || fallback;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/** expand #abc to #aabbcc; refuse anything that is not 3- or 6-digit hex */
function cleanHex(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (HEX.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return ("#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
  }
  return null;
}

function list<T>(v: unknown, f: (x: Record<string, unknown>, i: number) => T | null, cap: number = LIMITS.items): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const raw of v.slice(0, cap)) {
    if (!isObj(raw)) continue;
    const r = f(raw, out.length);
    if (r) out.push(r);
  }
  return out;
}

function tree(raw: unknown, depth: number, budget: { n: number }): TreeNode | null {
  if (!isObj(raw) || depth > LIMITS.depth || budget.n <= 0) return null;
  const label = cleanText(raw.label);
  if (!label) return null;
  budget.n -= 1;
  const node: TreeNode = { id: cleanId(raw.id, `n${LIMITS.nodes - budget.n}`), label };
  const note = cleanText(raw.note, LIMITS.body);
  if (note) node.note = note;
  if (Array.isArray(raw.children)) {
    const kids: TreeNode[] = [];
    for (const c of raw.children.slice(0, LIMITS.items)) {
      const k = tree(c, depth + 1, budget);
      if (k) kids.push(k);
    }
    if (kids.length) node.children = kids;
  }
  return node;
}

/* A flat forest (Z.ai's grammar spoke this way — parent links instead of
   nesting) folded into the canonical nested root. Bounded: the node
   budget and depth limit hold exactly as for a native nested root. */
function treeFromFlat(raw: unknown, budget: { n: number }): TreeNode | null {
  if (!Array.isArray(raw)) return null;
  type Flat = { node: TreeNode; parent?: string; raw: Record<string, unknown> };
  const flats: Flat[] = [];
  for (const item of raw.slice(0, LIMITS.nodes)) {
    if (!isObj(item) || budget.n <= 0) continue;
    const label = cleanText(item.label);
    if (!label) continue;
    budget.n -= 1;
    const node: TreeNode = { id: cleanId(item.id, `n${LIMITS.nodes - budget.n}`), label };
    const note = cleanText(item.note, LIMITS.body);
    if (note) node.note = note;
    flats.push({ node, parent: typeof item.parent === "string" ? cleanId(item.parent, "") : undefined, raw: item });
  }
  if (!flats.length) return null;
  const byId = new Map(flats.map((f) => [f.node.id, f]));
  const roots: TreeNode[] = [];
  for (const f of flats) {
    const parent = f.parent ? byId.get(f.parent) : undefined;
    if (parent && parent.node !== f.node) {
      if (!parent.node.children) parent.node.children = [];
      if (parent.node.children.length < LIMITS.items) parent.node.children.push(f.node);
    } else {
      roots.push(f.node);
    }
  }
  if (!roots.length) return null;
  if (roots.length === 1) return roots[0];
  return { id: "root", label: "Possibilities", children: roots };
}

const MANNERS = ["hint", "create", "explore", "turn"] as const;

/** Validate one unknown value into a spec, or null. Never throws. */
export function validateSpec(raw: unknown): VesselSpec | null {
  try {
    if (!isObj(raw) || typeof raw.kind !== "string") return null;
    if (JSON.stringify(raw).length > LIMITS.specBytes) return null;
    const title = cleanText(raw.title) ?? undefined;
    switch (raw.kind) {
      case "slider": {
        const items = list<SliderItem>(raw.items, (x, i) => {
          const label = cleanText(x.label);
          const min = num(x.min), max = num(x.max);
          if (!label || min === null || max === null || max <= min) return null;
          const span = max - min;
          const step = Math.min(span, Math.max(span / 1000, num(x.step) ?? span / 100));
          const v = num(x.value) ?? min + span / 2;
          return {
            id: cleanId(x.id, `s${i}`), label, min, max, step,
            value: Math.min(max, Math.max(min, v)),
            unit: cleanText(x.unit, 12) ?? undefined,
          };
        });
        return items.length ? { kind: "slider", title, items } : null;
      }
      case "actions": {
        const items = list<ActionItem>(raw.items, (x, i) => {
          const label = cleanText(x.label, 60);
          const prompt = cleanText(x.prompt, 400) ?? label;
          if (!label || !prompt) return null;
          const manner = typeof x.manner === "string" && (MANNERS as readonly string[]).includes(x.manner)
            ? (x.manner as ActionItem["manner"])
            : undefined;
          return { id: cleanId(x.id, `a${i}`), label, prompt, manner };
        });
        return items.length ? { kind: "actions", title, items } : null;
      }
      case "expandable": {
        const items = list<ExpandItem>(raw.items, (x, i) => {
          const t = cleanText(x.title), body = cleanText(x.body, LIMITS.body);
          return t && body ? { id: cleanId(x.id, `e${i}`), title: t, body } : null;
        });
        return items.length ? { kind: "expandable", title, items } : null;
      }
      case "cards": {
        const items = list<CardItem>(raw.items, (x, i) => {
          const t = cleanText(x.title);
          if (!t) return null;
          const accent = cleanHex(x.accent) ?? undefined;
          return { id: cleanId(x.id, `c${i}`), title: t, body: cleanText(x.body, LIMITS.body) ?? undefined, accent };
        });
        return items.length ? { kind: "cards", title, items } : null;
      }
      case "tree": {
        const budget = { n: LIMITS.nodes };
        const root = isObj(raw.root)
          ? tree(raw.root, 0, budget)
          : treeFromFlat(raw.nodes ?? raw.items, budget);
        return root ? { kind: "tree", title, root } : null;
      }
      case "palette": {
        const colors = list<{ id: string; name: string; hex: string }>(raw.colors, (x, i) => {
          const name = cleanText(x.name, 40);
          const hex = cleanHex(x.hex);
          return name && hex
            ? { id: cleanId(x.id, `p${i}`), name, hex } : null;
        }, 12);
        return colors.length ? { kind: "palette", title, colors } : null;
      }
      case "timeline": {
        const items = list<TimelineItem>(raw.items, (x, i) => {
          const l = cleanText(x.label);
          if (!l) return null;
          return {
            id: cleanId(x.id, `t${i}`), label: l,
            when: cleanText(x.when, 80) ?? undefined,
            body: cleanText(x.body, LIMITS.body) ?? undefined,
          };
        });
        return items.length ? { kind: "timeline", title, items } : null;
      }
      case "compare": {
        const columns = list<CompareColumn>(raw.columns, (x, i) => {
          const t = cleanText(x.title, 60);
          const rows = Array.isArray(x.rows)
            ? x.rows.slice(0, LIMITS.items).map((r) => cleanText(r)).filter((r): r is string => !!r)
            : [];
          return t && rows.length ? { id: cleanId(x.id, `k${i}`), title: t, rows } : null;
        });
        return columns.length >= 2 ? { kind: "compare", title, columns: columns.slice(0, 4) } : null;
      }
      case "diagram": {
        const nodes = list<DiagramNode>(raw.nodes, (x, i) => {
          const label = cleanText(x.label, 80);
          const x0 = num(x.x), y0 = num(x.y);
          if (!label || x0 === null || y0 === null) return null;
          return {
            id: cleanId(x.id, `d${i}`),
            label,
            x: Math.min(100, Math.max(0, x0)),
            y: Math.min(100, Math.max(0, y0)),
          };
        }, LIMITS.diagramNodes);
        if (nodes.length < 2) return null;
        const ids = new Set(nodes.map((n) => n.id));
        const edges = list<DiagramEdge>(raw.edges, (x) => {
          const from = cleanId(x.from, ""), to = cleanId(x.to, "");
          if (!from || !to || !ids.has(from) || !ids.has(to) || from === to) return null;
          return { from, to, label: cleanText(x.label, 40) ?? undefined };
        }, LIMITS.diagramEdges);
        return { kind: "diagram", title, nodes, edges };
      }
      case "field": {
        const fields = list<FieldItem>(raw.fields, (x, i) => {
          const label = cleanText(x.label, 80);
          if (!label) return null;
          const kind = x.kind === "number" ? "number" : x.kind === "choice" ? "choice" : "text";
          const options = kind === "choice" && Array.isArray(x.options)
            ? x.options.slice(0, LIMITS.fieldOptions).map((o) => cleanText(o, 80)).filter((o): o is string => !!o)
            : undefined;
          if (kind === "choice" && (!options || !options.length)) return null;
          const value = typeof x.value === "number"
            ? x.value
            : cleanText(x.value, 200) ?? undefined;
          return { id: cleanId(x.id, `f${i}`), label, kind, value, options };
        }, LIMITS.fieldFields);
        return fields.length ? { kind: "field", title, fields } : null;
      }
      case "meter": {
        const label = cleanText(raw.label, 80);
        const max = num(raw.max);
        const value = num(raw.value);
        if (!label || max === null || max <= 0 || value === null) return null;
        const tone = raw.tone === "calm" || raw.tone === "alive" || raw.tone === "deep" ? raw.tone : undefined;
        return { kind: "meter", title, label, value: Math.min(max, Math.max(0, value)), max, tone };
      }
      case "canvas": {
        const width = Math.min(LIMITS.canvasSide, Math.max(80, Math.round(num(raw.width) ?? 600)));
        const height = Math.min(LIMITS.canvasSide, Math.max(80, Math.round(num(raw.height) ?? 400)));
        const background = cleanHex(raw.background) ?? undefined;
        const elements = list<CanvasElement>(raw.elements, (x, i) => {
          const type = x.type;
          if (type !== "rect" && type !== "circle" && type !== "line" && type !== "text") return null;
          const x0 = num(x.x), y0 = num(x.y);
          if (x0 === null || y0 === null) return null;
          return {
            id: cleanId(x.id, `x${i}`), type, x: x0, y: y0,
            w: num(x.w) ?? undefined, h: num(x.h) ?? undefined, r: num(x.r) ?? undefined,
            fill: cleanHex(x.fill) ?? undefined,
            text: type === "text" ? cleanText(x.text, 120) ?? undefined : undefined,
            opacity: num(x.opacity) !== null ? Math.min(1, Math.max(0, num(x.opacity) as number)) : undefined,
          };
        }, LIMITS.canvasElements);
        return elements.length ? { kind: "canvas", title, width, height, background, elements } : null;
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/* ---------- fenced-block extraction (same file: no relative imports, so node's test runner loads it bare) ---------- */

/* A reply may carry instruments as fenced blocks:
     ```vessel
     { "kind": "slider", ... }
     ```
   The blocks are lifted out (the reader sees clean prose), each is
   validated, invalid ones are silently dropped — a broken instrument
   is never shown, and its fence is never left bleeding into the words.
   Streaming-safe: an unclosed fence is left in place until it closes
   (see elideFormingFence for the streaming display path). */
const FENCE = /```vessel[ \t]*\r?\n([\s\S]*?)\r?\n?```/g;
/** a vessel fence that opened but never closed — refused, lifted, never shown */
const UNCLOSED = /```vessel[ \t]*\r?\n[\s\S]*$/;

/* THE SAME BLOCK IN OTHER CLOTHES (founder, 2026-12-30: raw code stood under an answer): some of the house's writing voices close the
   block in [vessel]…[/vessel] or <vessel>…</vessel>, or leave the bare JSON at the end. All are read as the fence they stand for. */
const TAG_OPEN = /[[<](vessel|constellation)[\]>][ \t]*\r?\n?/g;
const TAG_CLOSE = /\r?\n?[ \t]*[[<]\/(?:vessel|constellation)[\]>]/g;
const BARE = /\n[ \t]*(\{\s*"kind"\s*:[\s\S]*)$/;

export function houseFences(text: string): string {
  const out = text.replace(TAG_CLOSE, "\n```").replace(TAG_OPEN, "```$1\n");
  if (out.includes("```")) return out;
  return out.replace(BARE, (_m, body: string) => "\n```vessel\n" + body.trimEnd() + (/\}\s*$/.test(body) ? "\n```" : ""));
}

export function extractVessel(raw: string): { text: string; specs: VesselSpec[] } {
  const text = houseFences(raw);
  const specs: VesselSpec[] = [];
  const clean = text.replace(FENCE, (_m, body: string) => {
    if (specs.length < LIMITS.perMessage) {
      try {
        const s = validateSpec(JSON.parse(body));
        if (s) specs.push(s);
      } catch {
        /* malformed JSON — dropped */
      }
    }
    return "";
  });
  const refused = clean.replace(UNCLOSED, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text: refused, specs };
}

/* ---------- streaming display (owner directive §4: never expose raw protocol text) ---------- */

/* While M.E.'s answer is still arriving, a vessel or constellation
   fence may be forming at the tail. The visitor must never watch the
   machinery — only the words are shown until the fence closes and the
   instrument stands. (ZAI-40: the constellation's fence hides the same
   way while it forms.) */
const FORMING_TAIL_RE = /(`{3}(v(e(s(s(el?)?)?)?)?|c(o(n(s(t[a-z]*)?)?)?)?)|\n[ \t]*[[<](v(e(s(s(el?)?)?)?)?|c(o(n(s(t[a-z]*)?)?)?)?)?|\n[ \t]*\{\s*("[a-z]*"?)?)[ \t]*$/;

const FENCE_OPENERS = ["```vessel", "```constellation"] as const;

export function elideFormingFence(raw: string): string {
  const text = houseFences(raw);
  /* the fence that matters is the one that opens LAST */
  let found: { opener: string; at: number } | null = null;
  for (const opener of FENCE_OPENERS) {
    const i = text.lastIndexOf(opener);
    if (i !== -1 && (!found || i > found.at)) found = { opener, at: i };
  }
  if (found) {
    const after = text[found.at + found.opener.length];
    if (after === undefined || /[\s]/.test(after)) {
      if (text.indexOf("```", found.at + found.opener.length) === -1) {
        return text.slice(0, found.at).trimEnd();
      }
      return text;
    }
  }
  /* a just-begun opener at the very tail ("```v") hides for its moment */
  return text.replace(FORMING_TAIL_RE, "").trimEnd();
}

/* ---------- the interaction event contract (owner directive §4) ---------- */

/* Every meaningful touch becomes ONE structured event carrying the
   instrument's identity, the component touched and the values it now
   holds — so M.E. understands what was modified and continues from
   that state. On the wire it rides the visitor's next message as one
   compact bracketed line, e.g.
       [vessel::slider vs0] change s2 value=72 unit=Hz
   The conversation remains the one transport; no new socket exists. */

export interface VesselEvent {
  kind: VesselKind;
  /** the instrument instance within its message ("vs0", "vs1", …) */
  specId: string;
  /** the touched component inside the instrument (button id, item id); "" = whole instrument */
  componentId: string;
  action: "act" | "change" | "pick" | "select" | "enter" | "submit";
  /** the values the touch carries (e.g. { value: 72 } or { choice: "amber" }) */
  values: Record<string, string | number | boolean>;
}

function cleanEventValue(v: unknown): string | number | boolean | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    const s = v.replace(/[\n\r]+/g, " ").slice(0, LIMITS.eventValue);
    return s || null;
  }
  return null;
}

/** Dress one touch as its honest line — bounded, machine-readable, quiet. */
export function vesselEventLine(ev: VesselEvent): string {
  if (!VESSEL_KINDS.includes(ev.kind)) return "";
  const specId = ev.specId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, LIMITS.eventComponent) || "vs0";
  const action = ev.action.replace(/[^a-z]/g, "").slice(0, 10) || "change";
  const componentId = ev.componentId
    ? " " + ev.componentId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, LIMITS.eventComponent)
    : "";
  const pairs: string[] = [];
  for (const [k, v] of Object.entries(ev.values ?? {})) {
    if (pairs.length >= LIMITS.eventPairs) break;
    const key = k.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
    const value = cleanEventValue(v);
    if (!key || value === null) continue;
    pairs.push(`${key}=${String(value)}`);
  }
  return `[vessel::${ev.kind} ${specId}] ${action}${componentId}${pairs.length ? " " + pairs.join(" ") : ""}`;
}

/** Read back one bracketed line into its structured event, or null. */
const EVENT_ACTIONS = ["act", "change", "pick", "select", "enter", "submit"];

export function parseVesselEventLine(line: string): VesselEvent | null {
  const m = /^\s*\[vessel::([a-z]+)\s+([a-zA-Z0-9_-]{1,40})\]\s+(.*?)\s*$/.exec(line);
  if (!m) return null;
  const kind = m[1] as VesselKind;
  if (!VESSEL_KINDS.includes(kind)) return null;
  /* tokens after the bracket: the first bare token is the component
     (an id never carries "="), tokens with "=" are the values */
  const tokens = (m[3] ?? "").split(/\s+/).filter(Boolean);
  let action: VesselEvent["action"] = "change";
  let rest = tokens;
  if (tokens.length && (EVENT_ACTIONS as string[]).includes(tokens[0])) {
    action = tokens[0] as VesselEvent["action"];
    rest = tokens.slice(1);
  }
  let componentId = "";
  if (rest.length && !rest[0].includes("=") && rest[0].length <= LIMITS.eventComponent) {
    componentId = rest[0].replace(/[^a-zA-Z0-9_-]/g, "").slice(0, LIMITS.eventComponent);
    rest = rest.slice(1);
  }
  const values: Record<string, string | number | boolean> = {};
  for (const pair of rest) {
    if (Object.keys(values).length >= LIMITS.eventPairs) break;
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    const key = pair.slice(0, eq).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
    const rawValue = pair.slice(eq + 1).slice(0, LIMITS.eventValue);
    if (!key || !rawValue) continue;
    const asNum = Number(rawValue);
    if (rawValue === "true") values[key] = true;
    else if (rawValue === "false") values[key] = false;
    else if (rawValue !== "" && Number.isFinite(asNum) && /^-?\d+(\.\d+)?$/.test(rawValue)) values[key] = asNum;
    else values[key] = rawValue;
  }
  return { kind, specId: m[2], componentId, action, values };
}

/** What the visitor changed, as one plain sentence M.E. can read next turn. */
export function describeState(spec: VesselSpec, values: Record<string, number | string | boolean>): string {
  if (spec.kind === "slider") {
    return spec.items.map((i) => `${i.label}: ${values[i.id] ?? i.value}${i.unit ? " " + i.unit : ""}`).join("; ");
  }
  return Object.entries(values).map(([k, v]) => `${k}: ${v}`).join("; ");
}

/** Dress drained touches as the lines that ride the visitor's message. */
export function renderTouchLines(events: VesselEvent[]): string {
  return events
    .slice(0, LIMITS.perMessageEvents)
    .map(vesselEventLine)
    .filter(Boolean)
    .join("\n");
}
