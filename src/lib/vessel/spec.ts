/* ------------------------------------------------------------------ */
/*  THE VESSEL — validated interaction specs.                          */
/*  M.E. (any provider) describes an instrument as DATA; this module   */
/*  is the only door. Unknown kinds, oversize payloads, bad numbers and */
/*  unsafe strings are dropped — nothing generated is ever executed.   */
/*  Pure, no I/O, safe on server and client.                           */
/* ------------------------------------------------------------------ */

export const VESSEL_KINDS = [
  "slider",
  "actions",
  "expandable",
  "cards",
  "tree",
  "palette",
  "timeline",
  "compare",
] as const;
export type VesselKind = (typeof VESSEL_KINDS)[number];

export interface SliderItem { id: string; label: string; min: number; max: number; step: number; value: number; unit?: string }
export interface ActionItem { id: string; label: string; prompt: string }
export interface ExpandItem { id: string; title: string; body: string }
export interface CardItem { id: string; title: string; body?: string; accent?: string }
export interface TreeNode { id: string; label: string; note?: string; children?: TreeNode[] }
export interface TimelineItem { id: string; label: string; body?: string }
export interface CompareColumn { id: string; title: string; rows: string[] }

export type VesselSpec =
  | { kind: "slider"; title?: string; items: SliderItem[] }
  | { kind: "actions"; title?: string; items: ActionItem[] }
  | { kind: "expandable"; title?: string; items: ExpandItem[] }
  | { kind: "cards"; title?: string; items: CardItem[] }
  | { kind: "tree"; title?: string; root: TreeNode }
  | { kind: "palette"; title?: string; colors: { id: string; name: string; hex: string }[] }
  | { kind: "timeline"; title?: string; items: TimelineItem[] }
  | { kind: "compare"; title?: string; columns: CompareColumn[] };

export const LIMITS = {
  items: 12,
  text: 280,
  body: 900,
  depth: 4,
  nodes: 48,
  specBytes: 16_000,
  perMessage: 4,
} as const;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/* strings: trimmed, bounded, control characters and angle brackets removed */
export function cleanText(v: unknown, max: number = LIMITS.text): string | null {
  if (typeof v !== "string") return null;
  // eslint-disable-next-line no-control-regex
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

function list<T>(v: unknown, f: (x: Record<string, unknown>, i: number) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const raw of v.slice(0, LIMITS.items)) {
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
          return label && prompt ? { id: cleanId(x.id, `a${i}`), label, prompt } : null;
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
          const accent = typeof x.accent === "string" && HEX.test(x.accent) ? x.accent : undefined;
          return { id: cleanId(x.id, `c${i}`), title: t, body: cleanText(x.body, LIMITS.body) ?? undefined, accent };
        });
        return items.length ? { kind: "cards", title, items } : null;
      }
      case "tree": {
        const root = tree(raw.root, 0, { n: LIMITS.nodes });
        return root ? { kind: "tree", title, root } : null;
      }
      case "palette": {
        const colors = list<{ id: string; name: string; hex: string }>(raw.colors, (x, i) => {
          const name = cleanText(x.name, 40);
          return name && typeof x.hex === "string" && HEX.test(x.hex)
            ? { id: cleanId(x.id, `p${i}`), name, hex: x.hex.toLowerCase() } : null;
        });
        return colors.length ? { kind: "palette", title, colors } : null;
      }
      case "timeline": {
        const items = list<TimelineItem>(raw.items, (x, i) => {
          const l = cleanText(x.label);
          return l ? { id: cleanId(x.id, `t${i}`), label: l, body: cleanText(x.body, LIMITS.body) ?? undefined } : null;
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
   validated, invalid ones are silently dropped. Streaming-safe: an
   unclosed fence is left in place until it closes. */
const FENCE = /```vessel[ \t]*\r?\n([\s\S]*?)\r?\n?```/g;

export function extractVessel(text: string): { text: string; specs: VesselSpec[] } {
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
  return { text: clean.replace(/\n{3,}/g, "\n\n").trim(), specs };
}

/** What the visitor changed, as one plain sentence M.E. can read next turn. */
export function describeState(spec: VesselSpec, values: Record<string, number | string | boolean>): string {
  if (spec.kind === "slider") {
    return spec.items.map((i) => `${i.label}: ${values[i.id] ?? i.value}${i.unit ? " " + i.unit : ""}`).join("; ");
  }
  return Object.entries(values).map(([k, v]) => `${k}: ${v}`).join("; ");
}

/* ================================================================== */
/*  CONTRACT v1 — the one canonical vessel contract                    */
/* ================================================================== */

export const VESSEL_SPEC_VERSION = 1 as const;

/** Catalog handed to the intelligence side: ONLY what is implemented. */
export function vesselCatalog(): { version: number; kinds: readonly VesselKind[] } {
  return { version: VESSEL_SPEC_VERSION, kinds: VESSEL_KINDS };
}

/** What the visitor did to an instrument — the single event shape. */
export interface VesselEvent {
  v: typeof VESSEL_SPEC_VERSION;
  creationId: string;       // the evolving creation this instrument belongs to
  specKey: string;          // stable id of the instrument inside the creation
  kind: VesselKind;
  componentId?: string;     // slider / card / node / colour id
  value?: number | string | boolean;
  summary: string;          // one plain sentence M.E. reads on its next turn
  ts: number;
}

/** Hide protocol text from the reader while a reply is still streaming:
 *  complete blocks vanish, and so does an unfinished one — including a
 *  half-typed opening fence ("```ve"). */
export function stripVesselForDisplay(text: string): string {
  let out = text.replace(FENCE, "");
  const open = out.indexOf("```vessel");
  if (open !== -1) out = out.slice(0, open);
  else {
    const m = out.match(/`{1,3}(v(e(s(s(e(l)?)?)?)?)?)?$/);
    if (m && m.index !== undefined && /^`{3}/.test(m[0])) out = out.slice(0, m.index);
  }
  return out.replace(/\n{3,}/g, "\n\n").trimEnd();
}

/** Stable key for an instrument inside a message (kind + position + title). */
export function specKeyOf(spec: VesselSpec, index: number): string {
  return `${spec.kind}-${index}-${(spec.title ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 16)}`;
}
