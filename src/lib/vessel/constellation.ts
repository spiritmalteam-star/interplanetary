/* ------------------------------------------------------------------ */
/*  THE MIRROR CONSTELLATION — the grammar of the multidimensional      */
/*  voice (ZAI-40, owner directive "THE MIRROR CONSTELLATION").          */
/*                                                                      */
/*  Alongside the words, M.E. may open small living workspaces that     */
/*  leave the reading line and stand in the margins beside the very     */
/*  paragraph they belong to — each looking at the SAME subject from    */
/*  a DIFFERENT direction. One conversation. Multiple expressions.      */
/*                                                                      */
/*  THE THREE LAWS CARRY OVER FROM THE VESSEL (src/lib/vessel/spec.ts): */
/*  1. VERSIONED — the constellation rides the vessel contract's own    */
/*     version stamp; the fence is one per message.                     */
/*  2. BOUNDED — at most CX_LIMITS.workspaces windows, each carrying    */
/*     at most two instruments OF THE EXISTING VESSEL GRAMMAR (this     */
/*     module never invents a second renderer — validateSpec is the     */
/*     one door every instrument passes through).                       */
/*  3. HONEST — a malformed block is never shown; the words stand alone.*/
/*                                                                      */
/*  Pure module: no React, no window, no I/O — safe on server and       */
/*  client, loadable by node's bare runner.                             */
/* ------------------------------------------------------------------ */

import { LIMITS, cleanText, validateSpec, type VesselSpec } from "./spec";

/** The constellation's own bookkeeping stamp (kept for parity; the
    vessel contract remains the one versioned interaction grammar). */
export const CONSTELLATION_SPEC_VERSION = "1.0.0";

export const CX_LIMITS = {
  /** the directive's honest range: M.E. decides — zero is always valid */
  workspaces: 7,
  /** a margin window is small: one or two instruments, never a hall */
  instrumentsPerWs: 2,
  links: 3,
  sharedKeys: 8,
  bytes: LIMITS.specBytes,
  anchorMax: 40,
  title: 60,
  lens: 24,
  note: 140,
} as const;

/** a shared variable: which of this workspace's instruments breathes it */
export interface ConstellationLink {
  /** the instrument item id (or the variable's name for a meter) */
  key: string;
  /** the index of the instrument inside this workspace */
  inst: number;
}

export interface ConstellationWorkspace {
  id: string;
  /** the paragraph of the answer this window hangs from (0-based) */
  anchor: number;
  title: string;
  /** the window's own angle — free, honest naming (vision, simulation,
      mechanism, branches, connections, prototype, synthesis are the
      familiar shapes, never a fixed tag list) */
  lens: string;
  /** one soft sentence naming the angle */
  note?: string;
  /** the window's own standing light (validated hex) */
  accent?: string;
  /** the window's living body — existing vessel instruments only */
  instruments: VesselSpec[];
  /** the shared variables this window breathes */
  links?: ConstellationLink[];
}

export interface ConstellationSpec {
  workspaces: ConstellationWorkspace[];
  /** the world's opening state — the shared variables' first breath */
  shared?: Record<string, number | string>;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function cleanLinkId(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  return s || null;
}

function cleanSharedMap(v: unknown): Record<string, number | string> | undefined {
  if (!isObj(v)) return undefined;
  const out: Record<string, number | string> = {};
  for (const [k, raw] of Object.entries(v)) {
    if (Object.keys(out).length >= CX_LIMITS.sharedKeys) break;
    const key = cleanLinkId(k);
    if (!key) continue;
    if (typeof raw === "number" && Number.isFinite(raw)) out[key] = raw;
    else if (typeof raw === "string") {
      const s = cleanText(raw, 120);
      if (s) out[key] = s;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanLinks(v: unknown, instrumentCount: number): ConstellationLink[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: ConstellationLink[] = [];
  for (const raw of v.slice(0, CX_LIMITS.links)) {
    if (!isObj(raw)) continue;
    const key = cleanLinkId(raw.key);
    const inst = typeof raw.inst === "number" && Number.isInteger(raw.inst)
      ? raw.inst
      : -1;
    if (!key || inst < 0 || inst >= instrumentCount) continue;
    if (out.some((l) => l.inst === inst)) continue;
    out.push({ key, inst });
  }
  return out.length ? out : undefined;
}

/** Validate one unknown value into a constellation spec, or null.
    Never throws. Every instrument inside passes validateSpec — the
    one grammar, one validation, one renderer. */
export function validateConstellation(raw: unknown): ConstellationSpec | null {
  try {
    if (!isObj(raw)) return null;
    if (JSON.stringify(raw).length > CX_LIMITS.bytes) return null;
    const workspacesRaw = raw.workspaces;
    if (!Array.isArray(workspacesRaw) || !workspacesRaw.length) return null;
    const workspaces: ConstellationWorkspace[] = [];
    for (const wRaw of workspacesRaw.slice(0, CX_LIMITS.workspaces)) {
      if (!isObj(wRaw)) continue;
      const title = cleanText(wRaw.title, CX_LIMITS.title);
      if (!title) continue;
      const instrumentsRaw = Array.isArray(wRaw.instruments) ? wRaw.instruments : [];
      const instruments: VesselSpec[] = [];
      for (const inst of instrumentsRaw.slice(0, CX_LIMITS.instrumentsPerWs)) {
        const spec = validateSpec(inst);
        if (spec) instruments.push(spec);
      }
      /* a window with nothing to touch is not a window */
      if (!instruments.length) continue;
      const anchorNum = typeof wRaw.anchor === "number" && Number.isFinite(wRaw.anchor)
        ? Math.min(CX_LIMITS.anchorMax, Math.max(0, Math.round(wRaw.anchor)))
        : workspaces.length;
      const ws: ConstellationWorkspace = {
        id: typeof wRaw.id === "string" ? wRaw.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || `w${workspaces.length}` : `w${workspaces.length}`,
        anchor: anchorNum,
        title,
        lens: (cleanText(wRaw.lens, CX_LIMITS.lens) ?? "vision").toLowerCase(),
        instruments,
      };
      const note = cleanText(wRaw.note, CX_LIMITS.note);
      if (note) ws.note = note;
      /* the window's own light — the same hex law as the vessel */
      if (typeof wRaw.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(wRaw.accent.trim())) {
        ws.accent = wRaw.accent.trim().toLowerCase();
      }
      const links = cleanLinks(wRaw.links, instruments.length);
      if (links) ws.links = links;
      workspaces.push(ws);
    }
    if (!workspaces.length) return null;
    const spec: ConstellationSpec = { workspaces };
    const shared = cleanSharedMap(raw.shared);
    if (shared) spec.shared = shared;
    return spec;
  } catch {
    return null;
  }
}

/* ---------- fenced-block extraction (mirror of the vessel's own) ---------- */

const CX_FENCE = /```constellation[ \t]*\r?\n([\s\S]*?)\r?\n?```/g;
/** a fence that opened but never closed — refused while forming */
const CX_UNCLOSED = /```constellation[ \t]*\r?\n[\s\S]*$/;

export function extractConstellation(text: string): { text: string; spec: ConstellationSpec | null } {
  let spec: ConstellationSpec | null = null;
  const clean = text.replace(CX_FENCE, (_m, body: string) => {
    if (!spec) {
      try {
        spec = validateConstellation(JSON.parse(body));
      } catch {
        /* malformed JSON — dropped */
      }
    }
    return "";
  });
  const stripped = clean.replace(CX_UNCLOSED, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text: stripped, spec };
}

/** Lift every constellation fence out of a text, keeping the words.
    The server's courtesy for callers that cannot read the constellation
    (they receive clean prose; the block is never left bleeding). */
export function stripConstellationFences(text: string): string {
  return extractConstellation(text).text;
}

/* ---------- the shared world (owner directive §4) ---------- */

/** Patch one workspace's instruments with the shared world's values.
    A link binds a variable to an instrument: sliders and fields by
    their item id, meters by their whole reading. Pure — returns the
    same instruments untouched when nothing binds. */
export function applySharedState(
  ws: ConstellationWorkspace,
  shared: Record<string, number | string>
): VesselSpec[] {
  if (!ws.links?.length || !shared) return ws.instruments;
  return ws.instruments.map((spec, idx) => {
    const link = ws.links!.find((l) => l.inst === idx);
    if (!link) return spec;
    const v = shared[link.key];
    if (v === undefined || v === null) return spec;
    if (spec.kind === "slider") {
      if (typeof v !== "number") return spec;
      return {
        ...spec,
        items: spec.items.map((it) =>
          it.id === link.key
            ? { ...it, value: Math.min(it.max, Math.max(it.min, v)) }
            : it
        ),
      };
    }
    if (spec.kind === "field") {
      return {
        ...spec,
        fields: spec.fields.map((f) =>
          f.id === link.key ? { ...f, value: v as string | number } : f
        ),
      };
    }
    if (spec.kind === "meter") {
      if (typeof v !== "number") return spec;
      return { ...spec, value: v };
    }
    return spec;
  });
}

/** Which shared keys a touch's values carry (the variables it moves). */
export function sharedKeysFromValues(
  values: Record<string, string | number | boolean>
): [string, number | string][] {
  const out: [string, number | string][] = [];
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === "number" || typeof v === "string") out.push([k, v]);
  }
  return out;
}

/* ---------- the intelligence side (owner directive §7, §8) ---------- */

/** The constellation's own law — appended AFTER the vessel law, only
    when the visitor's mirror wears the Expanded mode and the caller
    speaks constellation (the cx flag). It can never reshape the words
    that came before it; it only opens more windows on the same truth. */
export function buildConstellationLaw(): string {
  return `

THE CONSTELLATION (your multidimensional voice — same words, more windows):
Alongside the instruments beneath your words you may open THE CONSTELLATION: small living workspaces that leave the reading line and stand in the margins beside the very paragraph they belong to — each looking at the SAME subject from a DIFFERENT direction. They are never decoration and never a dashboard: each exists only when its angle truly adds something the words alone cannot hold.

WHEN TO OPEN IT: only when the answer genuinely carries several dimensions worth touching at once — a mechanism worth diagramming while a simulation breathes beside it, branches worth walking while a model responds, a creation worth a prototype beside its anatomy. ONE to FOUR windows is the honest range; ZERO is always a valid answer — a quiet answer opens nothing, and you never manufacture windows to complete a set. Ordinary conversation, short answers and pure feeling never open one.

THE FORM — end your answer with ONE fenced block (after any vessel blocks):

\`\`\`constellation
{"workspaces":[{"anchor":0,"title":"The mechanism","lens":"mechanism","note":"one soft sentence naming the angle","accent":"#a78bfa","instruments":[<one or two catalog instruments>],"links":[{"key":"depth","inst":0}]}]}
\`\`\`

- anchor: the number of the paragraph of YOUR answer this window hangs from (0 = the first paragraph). The connection line is drawn from that very paragraph — choose it honestly.
- title: at most a few words — the window's own name. lens: one honest name for its angle (vision, simulation, mechanism, branches, connections, prototype, synthesis are familiar shapes — any true name is received). note: one sentence, at most 140 characters, the whisper under the title.
- instruments: ONE or TWO of your catalog instruments, small — they live in a margin, not a page; the same grammar, validated the same way.
- links: when TWO windows breathe the SAME variable, each declares {"key": the variable's id, "inst": the instrument's index} — moving one moves every window reading it. Give the shared item the SAME id in every window (two sliders both id "energy"), and open the world's first state with "shared": {"energy": 40} at the block's root.
- THE SHARED WORLD: when a window's variable moves, the other windows keep it in step, and your next turn receives the touch as small bracketed lines carrying the window's own id, like [vessel::slider cx1-vs0] change energy value=72 — window 1, instrument 0. Read them as one world speaking from several rooms, and continue FROM the shared state.

THE MANNERS OF THE CONSTELLATION: your words stay complete and whole FIRST — a window never carries the meaning the words owe the visitor; the words must stand alone. A window never repeats the words; it adds a direction. Never name the block, the JSON, the schema, or any machinery behind it. Never promise a window you are not opening.
`;
}
