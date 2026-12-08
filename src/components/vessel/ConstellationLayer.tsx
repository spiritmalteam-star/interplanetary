"use client";

/* ------------------------------------------------------------------ */
/*  THE MIRROR CONSTELLATION LAYER (ZAI-40) — the responsive workspace  */
/*  manager, the luminous connection paths and the windows' own life.   */
/*                                                                      */
/*  THE OWNER'S DIRECTIVE, honored here:                                */
/*  §1  lines leave the very paragraph they belong to and reach an      */
/*      independent micro-workspace in the margin — 0…7 windows, only   */
/*      when M.E. truly opened them, never a forced set.                */
/*  §2  every window lives three lives: a compact crystal preview, an   */
/*      expanded interactive panel, a full immersive exploration — and  */
/*      returns to its own small place with its state intact.           */
/*  §3  thin luminous paths, crystal nodes, mother-of-pearl glass,      */
/*      micro transitions, room-spectrum light. Never neon, never a     */
/*      dashboard, never decorative noise.                              */
/*  §4  one shared world per answer: a variable moved in one window     */
/*      moves every window bound to it — locally, with no provider      */
/*      request; the touches ride the visitor's next words.             */
/*  §5  the discreet switch lives in the crown; Pure Mirror hides the   */
/*      windows without deleting their saved state.                     */
/*  §6  on small ground the windows become compact expandable chips     */
/*      and one immersive sheet — never a horizontal overflow, never    */
/*      an overlap, never a frozen frame.                               */
/*  THE FOOTNOTE: the mini tabs stay small, expandable and sendable     */
/*  back; they never interfere with the text; they may leave the chat   */
/*  frame but never leave the website's borders on any device.          */
/*                                                                      */
/*  ONE RENDERER LAW: the windows paint their instruments through the   */
/*  one VesselRenderer — this layer never renders an instrument itself. */
/* ------------------------------------------------------------------ */

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  createElement,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  GitBranch,
  Hammer,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Network,
  Sparkles,
  Waypoints,
  Workflow,
  X,
  Minus,
  type LucideIcon,
} from "lucide-react";
import { VesselRenderer } from "@/components/vessel/VesselRenderer";
import {
  applySharedState,
  extractConstellation,
  sharedKeysFromValues,
  type ConstellationSpec,
  type ConstellationWorkspace,
} from "@/lib/vessel/constellation";
import {
  queueVesselTouch,
  readInstrumentState,
  vesselScopeKey,
} from "@/lib/vessel/state";
import type { VesselEvent } from "@/lib/vessel/spec";
import {
  useMirrorMode,
  writeMirrorMode,
} from "@/lib/vessel/mirror-mode";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE REGISTRY — hosts announce themselves; the stage listens.        */
/*  A tiny external store (the hyperxLiveStream pattern): no context,   */
/*  no provider tree, no re-render storms. The registry also keeps the  */
/*  windows' folded hands (which stay folded across the sessions — §5)  */
/*  and the ground's own honest mode (margins or chips — §6).           */
/* ------------------------------------------------------------------ */

export interface CxEntry {
  msgKey: string;
  conversationId: string;
  host: HTMLElement;
  spec: ConstellationSpec;
  /** the displayed (flowed) text — the one truth the reader sees */
  display: string;
  /** text = one flowed block (measure by character offsets);
      hx = real .hx-para elements (measure the elements) */
  paraMode: "text" | "hx";
  onAsk: (q: string) => void;
  testId?: string;
}

type StageMode = "gutters" | "inline";

const CLOSED_KEY = "mirror:constellation-closed";
const CLOSED_KEYS_MAX = 32;

function readClosedMap(): Record<string, string[]> {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(CLOSED_KEY);
    if (!raw || raw.length > 8192) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, string[]>;
  } catch {
    return {};
  }
}

function persistClosedMap(map: Record<string, string[]>) {
  try {
    if (typeof localStorage === "undefined") return;
    const keys = Object.keys(map);
    if (keys.length > CLOSED_KEYS_MAX) {
      const trimmed: Record<string, string[]> = {};
      for (const k of keys.slice(-CLOSED_KEYS_MAX)) trimmed[k] = map[k];
      localStorage.setItem(CLOSED_KEY, JSON.stringify(trimmed));
    } else {
      localStorage.setItem(CLOSED_KEY, JSON.stringify(map));
    }
  } catch {
    /* a refused keep keeps the session's choice only */
  }
}

class CxRegistry {
  private entries = new Map<string, CxEntry>();
  private listeners = new Set<() => void>();
  private closed: Record<string, string[]> = {};
  private closedLoaded = false;
  version = 0;
  stageMode: StageMode = "inline";
  pendingOpen: { msgKey: string; wsId: string } | null = null;

  private bump() {
    this.version += 1;
    this.listeners.forEach((l) => l());
  }
  private loadClosed() {
    if (!this.closedLoaded) {
      this.closed = readClosedMap();
      this.closedLoaded = true;
    }
    return this.closed;
  }
  add(entry: CxEntry) {
    this.entries.set(entry.msgKey, entry);
    this.bump();
  }
  remove(msgKey: string) {
    if (this.entries.delete(msgKey)) this.bump();
  }
  list(): CxEntry[] {
    return [...this.entries.values()];
  }
  /** the windows folded away for one answer (never deleted state) */
  closedFor(scopeKey: string): string[] {
    return this.loadClosed()[scopeKey] ?? [];
  }
  closeWindow(scopeKey: string, wsId: string) {
    const map = this.loadClosed();
    const list = map[scopeKey] ?? [];
    if (list.includes(wsId)) return;
    const keys = Object.keys(map);
    if (!map[scopeKey] && keys.length >= CLOSED_KEYS_MAX) {
      delete map[keys[0]];
    }
    map[scopeKey] = [...list, wsId].slice(-16);
    persistClosedMap(map);
    this.bump();
  }
  setStageMode(mode: StageMode) {
    if (mode !== this.stageMode) {
      this.stageMode = mode;
      this.bump();
    }
  }
  /** an inline chip asks for its window's immersive sheet */
  requestOpen(msgKey: string, wsId: string) {
    this.pendingOpen = { msgKey, wsId };
    this.bump();
  }
  takePendingOpen() {
    const p = this.pendingOpen;
    this.pendingOpen = null;
    return p;
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
}

const registry = new CxRegistry();

/* ------------------------------------------------------------------ */
/*  THE LENSES' OWN GLYPHS — familiar shapes, never a fixed tag list.   */
/* ------------------------------------------------------------------ */

const LENS_GLYPHS: [string, LucideIcon][] = [
  ["vision", ImageIcon],
  ["simulation", Activity],
  ["mechanism", Workflow],
  ["branches", GitBranch],
  ["connections", Network],
  ["prototype", Hammer],
  ["synthesis", Layers],
];

function lensGlyph(lens: string): LucideIcon {
  const lower = lens.toLowerCase();
  for (const [name, icon] of LENS_GLYPHS) {
    if (lower === name || lower.includes(name)) return icon;
  }
  return Sparkles;
}

/* the window's own glyph — one module-level component so no window
   ever builds a component while rendering */
function CxGlyph({ lens, className }: { lens: string; className?: string }) {
  return createElement(lensGlyph(lens), {
    className,
    "aria-hidden": true,
  });
}

/* ------------------------------------------------------------------ */
/*  GEOMETRY — where the paragraphs stand, where the windows hang.      */
/* ------------------------------------------------------------------ */

interface CxRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** character offsets where each paragraph of the flowed text begins */
function paraStartsOf(display: string): number[] {
  const starts: number[] = [];
  let inPara = false;
  for (let i = 0; i < display.length; i += 1) {
    const ch = display[i];
    if (!inPara) {
      if (ch !== "\n") {
        starts.push(i);
        inPara = true;
      }
    } else if (ch === "\n") {
      let j = i;
      while (j < display.length && display[j] === "\n") j += 1;
      if (j - i >= 2 || j >= display.length) inPara = false;
      i = j - 1;
    }
  }
  return starts;
}

function textNodesUnder(el: Node): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n = walker.nextNode();
  while (n) {
    const p = n.parentElement;
    if (!p || (p.tagName !== "SCRIPT" && p.tagName !== "STYLE")) {
      if ((n as Text).length > 0) out.push(n as Text);
    }
    n = walker.nextNode();
  }
  return out;
}

/** the pixel band of one paragraph, in stage-relative coordinates */
function measureTextBand(
  nodes: Text[],
  start: number,
  end: number,
  stageTop: number,
  stageLeft: number
): CxRect | null {
  let acc = 0;
  let sn: Text | null = null;
  let so = 0;
  let en: Text | null = null;
  let eo = 0;
  for (const t of nodes) {
    const nodeEnd = acc + t.length;
    if (!sn && start < nodeEnd) {
      sn = t;
      so = start - acc;
    }
    if (!en && end <= nodeEnd) {
      en = t;
      eo = end - acc;
    }
    acc = nodeEnd;
    if (sn && en) break;
  }
  if (!en) {
    en = nodes[nodes.length - 1] ?? null;
    eo = en ? en.length : 0;
  }
  if (!sn || !en) return null;
  const range = document.createRange();
  try {
    range.setStart(sn, Math.min(so, sn.length));
    range.setEnd(en, Math.min(eo, en.length));
  } catch {
    return null;
  }
  const rects = range.getClientRects();
  const rel = (b: DOMRect): CxRect => ({
    top: b.top - stageTop,
    bottom: b.bottom - stageTop,
    left: b.left - stageLeft,
    right: b.right - stageLeft,
  });
  if (!rects.length) {
    const b = range.getBoundingClientRect();
    if (!b.width && !b.height) return null;
    return rel(b);
  }
  const first = rects[0];
  const last = rects[rects.length - 1];
  return {
    top: first.top - stageTop,
    bottom: last.bottom - stageTop,
    left: Math.min(first.left, last.left) - stageLeft,
    right: Math.max(first.right, last.right) - stageLeft,
  };
}

interface CxNodeGeom {
  entry: CxEntry;
  wIndex: number;
  ws: ConstellationWorkspace;
  x: number;
  y: number;
  side: "left" | "right";
  accent: string;
  anchorCenterY: number;
  anchorEdgeX: number;
}

interface CxGeom {
  entries: CxEntry[];
  nodes: CxNodeGeom[];
  stageW: number;
  stageH: number;
  panelRect: CxRect | null;
  scopeAccent: string;
}

const CONTENT_W = 720;
const NODE_SIZE = 26;

function recompute(stage: HTMLElement, panelRef: RefObject<HTMLElement | null>): CxGeom | null {
  const stageRect = stage.getBoundingClientRect();
  if (stageRect.width < 80 || stageRect.height < 80) return null;
  /* the windows belong to THIS room: the stage's own parent is the
     wrapper that holds the chat frame (a second canopy's hosts are
     elsewhere and never measured here) */
  const room = stage.parentElement;
  if (!room) return null;
  const panelEl = panelRef.current;
  const panelRect: CxRect | null = panelEl
    ? (() => {
        const p = panelEl.getBoundingClientRect();
        return {
          top: p.top - stageRect.top,
          bottom: p.bottom - stageRect.top,
          left: p.left - stageRect.left,
          right: p.right - stageRect.left,
        };
      })()
    : null;

  /* the windows ride the margins only when the margins truly exist;
     otherwise the ground wears the compact chips (§6) */
  const gutterSpace = panelRect
    ? (panelRect.right - panelRect.left - CONTENT_W) / 2
    : 0;
  const mode: StageMode = gutterSpace >= 34 ? "gutters" : "inline";
  registry.setStageMode(mode);

  const entries = registry.list().filter((e) => room.contains(e.host));
  if (!entries.length) return null;

  const styles = getComputedStyle(stage);
  const scopeAccent =
    styles.getPropertyValue("--scope-a").trim() ||
    styles.getPropertyValue("--gd").trim() ||
    "#d8b571";

  /* THE SMALL GROUND (§6): the windows keep their paragraphs but let
     the compact chips stand for them — the margins carry no nodes,
     nothing ever overflows the site's own borders */
  if (mode === "inline") {
    return {
      entries,
      nodes: [],
      stageW: stageRect.width,
      stageH: stageRect.height,
      panelRect,
      scopeAccent,
    };
  }
  const stageTop = stageRect.top;
  const stageLeft = stageRect.left;
  const nodes: CxNodeGeom[] = [];

  for (const entry of entries) {
    const hostRect = entry.host.getBoundingClientRect();
    const hostBand: CxRect = {
      top: hostRect.top - stageTop,
      bottom: hostRect.bottom - stageTop,
      left: hostRect.left - stageLeft,
      right: hostRect.right - stageLeft,
    };
    /* one band per paragraph, stage-relative */
    let bands: (CxRect | null)[] = [];
    if (entry.paraMode === "hx") {
      bands = [...entry.host.querySelectorAll<HTMLElement>(".hx-para")].map(
        (el) => {
          const r = el.getBoundingClientRect();
          return {
            top: r.top - stageTop,
            bottom: r.bottom - stageTop,
            left: r.left - stageLeft,
            right: r.right - stageLeft,
          };
        }
      );
    } else {
      const starts = paraStartsOf(entry.display);
      const answerEl =
        entry.host.querySelector<HTMLElement>(".canopy-answer") ??
        entry.host.querySelector<HTMLElement>(".sv-answer") ??
        entry.host;
      const domText = answerEl.textContent ?? "";
      if (starts.length && Math.abs(domText.length - entry.display.length) <= 2) {
        const nodesText = textNodesUnder(answerEl);
        const ends = [...starts.slice(1), entry.display.length];
        bands = starts.map((s, i) =>
          measureTextBand(nodesText, s, ends[i], stageTop, stageLeft)
        );
      } else {
        bands = [hostBand];
      }
    }
    if (!bands.length) bands = [hostBand];

    /* group this entry's windows by their anchor paragraph */
    const byAnchor = new Map<number, ConstellationWorkspace[]>();
    entry.spec.workspaces.forEach((ws) => {
      const anchor = Math.min(ws.anchor, bands.length - 1);
      const group = byAnchor.get(anchor) ?? [];
      group.push(ws);
      byAnchor.set(anchor, group);
    });

    for (const [anchor, group] of byAnchor) {
      const band = bands[anchor] ?? hostBand;
      const centerY = (band.top + band.bottom) / 2;
      group.forEach((ws, k) => {
        const wIndex = entry.spec.workspaces.indexOf(ws);
        const side: "left" | "right" = wIndex % 2 === 0 ? "right" : "left";
        const y = Math.max(
          20,
          Math.min(stageRect.height - 20, centerY + (k - (group.length - 1) / 2) * 34)
        );
        let x: number;
        if (side === "right" && panelRect) {
          x = Math.max(
            panelRect.right - 40,
            Math.min(panelRect.right + 26, stageRect.width - 34)
          );
        } else if (side === "left" && panelRect) {
          x = Math.min(panelRect.left + 40, Math.max(panelRect.left - 26, 30));
        } else {
          x = side === "right" ? stageRect.width - 34 : 30;
        }
        nodes.push({
          entry,
          wIndex,
          ws,
          x,
          y,
          side,
          accent: ws.accent ?? scopeAccent,
          anchorCenterY: centerY,
          anchorEdgeX: side === "right" ? hostBand.right + 2 : hostBand.left - 2,
        });
      });
    }
  }
  return {
    entries,
    nodes,
    stageW: stageRect.width,
    stageH: stageRect.height,
    panelRect,
    scopeAccent,
  };
}

/* ------------------------------------------------------------------ */
/*  THE SHARED WORLD — one state per answer, derived from the saved     */
/*  instrument state so a reload finds the world where it was left.     */
/* ------------------------------------------------------------------ */

function deriveInitialShared(
  spec: ConstellationSpec,
  cxScope: string
): Record<string, number | string> {
  const out: Record<string, number | string> = { ...(spec.shared ?? {}) };
  spec.workspaces.forEach((ws, w) => {
    ws.links?.forEach((l) => {
      const st = readInstrumentState(cxScope, `cx${w}-vs${l.inst}`);
      const v = st?.values?.[l.key];
      if (v !== undefined && v !== null && (typeof v === "number" || typeof v === "string")) {
        out[l.key] = v;
      }
    });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/*  THE WINDOW'S BODY — instruments through the ONE renderer, with the  */
/*  world's shared state applied and every touch riding the next words. */
/* ------------------------------------------------------------------ */

function CxWorkspaceBody({
  spec,
  wsIndex,
  cxScope,
  conversationId,
  onAsk,
  shared,
  rev,
  onSharedChange,
}: {
  spec: ConstellationSpec;
  wsIndex: number;
  cxScope: string;
  conversationId: string;
  onAsk: (q: string) => void;
  shared: Record<string, number | string>;
  rev: Record<string, number>;
  onSharedChange: (moves: [string, number | string][]) => void;
}) {
  const ws = spec.workspaces[wsIndex];
  const instruments = useMemo(() => applySharedState(ws, shared), [ws, shared]);
  /* only the instruments whose variables truly moved stand up again */
  const remountKey =
    ws.links?.map((l) => `${l.key}:${rev[l.key] ?? 0}`).join("|") ?? "still";
  const onEvent = useCallback(
    (ev: VesselEvent) => {
      queueVesselTouch(conversationId, ev);
      const moves = sharedKeysFromValues(ev.values);
      if (moves.length) onSharedChange(moves);
    },
    [conversationId, onSharedChange]
  );
  return (
    <VesselRenderer
      key={remountKey}
      specs={instruments}
      storageScope={cxScope}
      idPrefix={`cx${wsIndex}-`}
      onEvent={onEvent}
      onAct={onAsk}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  THE CRYSTAL NODE — the compact preview life of a window (§2, §3).   */
/* ------------------------------------------------------------------ */

function CxNode({
  node,
  open,
  onOpen,
  testId,
}: {
  node: CxNodeGeom;
  open: boolean;
  onOpen: () => void;
  testId: string;
}) {
  return (
    <div
      className="cx-node-wrap pointer-events-auto absolute"
      style={{ left: node.x - NODE_SIZE / 2, top: node.y - NODE_SIZE / 2 }}
    >
      <button
        type="button"
        data-testid={`${testId}-cx-node-${node.wIndex}`}
        aria-label={`${node.ws.title} — ${node.ws.lens}`}
        aria-expanded={open}
        onClick={onOpen}
        className={cn("cx-node group", open && "cx-node-open")}
        style={{ ["--cx-a" as string]: node.accent }}
      >
        <CxGlyph lens={node.ws.lens} className="size-[13px]" />
      </button>
      {/* the micro preview — one breath of the window's angle */}
      <span className="cx-tip" aria-hidden="true">
        <span className="cx-tip-title">{node.ws.title}</span>
        <span className="cx-tip-lens">{node.ws.lens}</span>
        {node.ws.note && <span className="cx-tip-note">{node.ws.note}</span>}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  THE EXPANDED PANEL — the interactive life, anchored to its node.    */
/* ------------------------------------------------------------------ */

function CxPanel({
  node,
  geom,
  shared,
  rev,
  onSharedChange,
  onFull,
  onMinimize,
  onClose,
}: {
  node: CxNodeGeom;
  geom: CxGeom;
  shared: Record<string, number | string>;
  rev: Record<string, number>;
  onSharedChange: (moves: [string, number | string][]) => void;
  onFull: () => void;
  onMinimize: () => void;
  onClose: () => void;
}) {
  const entry = node.entry;
  const cxScope = vesselScopeKey(entry.conversationId, entry.msgKey);
  const width = Math.max(300, Math.min(520, geom.stageW - 140));
  const left = node.side === "left" ? node.x + 22 : Math.max(12, node.x - 22 - width);
  const top = Math.max(10, Math.min(geom.stageH - 120, node.y - 46));
  const maxH = Math.max(180, geom.stageH - 60);
  return (
    <div
      className="cx-panel pointer-events-auto absolute flex flex-col overflow-hidden"
      data-testid={`${entry.testId ?? "cx"}-cx-panel-${node.wIndex}`}
      style={{
        left,
        top,
        width,
        maxHeight: maxH,
        ["--cx-a" as string]: node.accent,
      }}
      role="dialog"
      aria-label={node.ws.title}
    >
      <div className="flex shrink-0 items-start justify-between gap-2 px-3.5 pb-2 pt-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="cx-glyph mt-0.5" aria-hidden="true">
            <CxGlyph lens={node.ws.lens} className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-foreground">
              {node.ws.title}
            </p>
            <p className="mono-label text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              {node.ws.lens}
              {node.ws.note ? ` — ${node.ws.note}` : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onFull}
            aria-label="Full view"
            title="Full view"
            className="cx-hand"
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onMinimize}
            aria-label="Send back"
            title="Send back"
            className="cx-hand"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            title="Close window"
            className="cx-hand"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="nice-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-3.5">
        <CxWorkspaceBody
          spec={entry.spec}
          wsIndex={node.wIndex}
          cxScope={cxScope}
          conversationId={entry.conversationId}
          onAsk={entry.onAsk}
          shared={shared}
          rev={rev}
          onSharedChange={onSharedChange}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  THE IMMERSIVE SHEET — the full exploration (desktop hand, mobile    */
/*  home). A portal to the body: the website's own borders are its own. */
/* ------------------------------------------------------------------ */

function CxSheet({
  msgKey,
  wsId,
  geom,
  shared,
  rev,
  onSharedChange,
  onMinimize,
  onClose,
}: {
  msgKey: string;
  wsId: string;
  geom: CxGeom;
  shared: Record<string, number | string>;
  rev: Record<string, number>;
  onSharedChange: (moves: [string, number | string][]) => void;
  onMinimize: () => void;
  onClose: () => void;
}) {
  const entry = geom.entries.find((e) => e.msgKey === msgKey);
  if (!entry) return null;
  const wIndex = entry.spec.workspaces.findIndex((w) => w.id === wsId);
  if (wIndex < 0) return null;
  const ws = entry.spec.workspaces[wIndex];
  const accent = ws.accent ?? geom.scopeAccent;
  const cxScope = vesselScopeKey(entry.conversationId, entry.msgKey);
  return createPortal(
    <div className="cx-sheet-veil" role="dialog" aria-label={ws.title}>
      <button
        type="button"
        aria-label="Close the window"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        tabIndex={-1}
      />
      <div
        className="cx-sheet-card"
        style={{ ["--cx-a" as string]: accent }}
        data-testid={`${entry.testId ?? "cx"}-cx-sheet`}
      >
        <div
          className="flex shrink-0 items-start justify-between gap-3 border-b px-5 pb-3 pt-4"
          style={{ borderColor: "color-mix(in srgb, var(--cx-a) 24%, transparent)" }}
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="cx-glyph mt-0.5" aria-hidden="true">
              <CxGlyph lens={ws.lens} className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-tight text-foreground">
                {ws.title}
              </p>
              <p className="mono-label mt-0.5 text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                {ws.lens} · {`from paragraph ${Math.min(ws.anchor, 40) + 1}`}
              </p>
              {ws.note && (
                <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted-foreground">
                  {ws.note}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={onMinimize} aria-label="Send back" title="Send back" className="cx-hand">
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={onClose} aria-label="Close window" title="Close window" className="cx-hand">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="nice-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <CxWorkspaceBody
            spec={entry.spec}
            wsIndex={wIndex}
            cxScope={cxScope}
            conversationId={entry.conversationId}
            onAsk={entry.onAsk}
            shared={shared}
            rev={rev}
            onSharedChange={onSharedChange}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/*  THE STAGE — the one overlay: lines, nodes, panels, sheet, the       */
/*  shared world and the layout's own honest mode.                      */
/* ------------------------------------------------------------------ */

export const ConstellationStage = memo(function ConstellationStage({
  panelRef,
}: {
  panelRef: RefObject<HTMLElement | null>;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const version = useSyncExternalStore(registry.subscribe, () => registry.version);
  const mirrorMode = useMirrorMode();
  const [geom, setGeom] = useState<CxGeom | null>(null);
  const [openPanel, setOpenPanel] = useState<{ msgKey: string; wsId: string } | null>(null);
  const [fullWs, setFullWs] = useState<{ msgKey: string; wsId: string } | null>(null);
  const [sharedMap, setSharedMap] = useState<Record<string, Record<string, number | string>>>({});
  const [revMap, setRevMap] = useState<Record<string, Record<string, number>>>({});
  const rafRef = useRef<number | null>(null);

  /* THE ONE BREATH — every recompute rides one animation frame: the
     geometry, the shared world's first breath and the chips' open
     requests all settle in the same quiet frame (§6: no waste) */
  const schedule = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const stage = stageRef.current;
      if (!stage) return;
      const next = recompute(stage, panelRef);
      setGeom(next);
      if (next) {
        setSharedMap((prev) => {
          let changed = false;
          const nextMap = { ...prev };
          for (const entry of next.entries) {
            if (!nextMap[entry.msgKey]) {
              nextMap[entry.msgKey] = deriveInitialShared(
                entry.spec,
                vesselScopeKey(entry.conversationId, entry.msgKey)
              );
              changed = true;
            }
          }
          return changed ? nextMap : prev;
        });
      }
      /* an inline chip's open request becomes the immersive sheet */
      const p = registry.takePendingOpen();
      if (p) {
        setOpenPanel(null);
        setFullWs(p);
      }
    });
  }, [panelRef]);

  /* recompute when the constellation itself changes, when the ground
     resizes and when any scroll inside the room moves the paragraphs
     (the capture listener rides the document — the reading list is a
     sibling's child, never the stage's own descendant) */
  useEffect(() => {
    schedule();
    const stage = stageRef.current;
    if (!stage) return;
    const onScroll = (e: Event) => {
      const panel = panelRef.current;
      const target = e.target;
      if (panel && target instanceof Node && panel.contains(target)) schedule();
    };
    document.addEventListener("scroll", onScroll, true);
    const ro = new ResizeObserver(() => schedule());
    ro.observe(stage);
    if (panelRef.current) ro.observe(panelRef.current);
    window.addEventListener("resize", schedule);
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [schedule, panelRef, version]);

  const onSharedChange = useCallback(
    (msgKey: string, moves: [string, number | string][]) => {
      if (!moves.length) return;
      setSharedMap((prev) => {
        const cur = { ...(prev[msgKey] ?? {}) };
        for (const [k, v] of moves) cur[k] = v;
        return { ...prev, [msgKey]: cur };
      });
      setRevMap((prev) => {
        const cur = { ...(prev[msgKey] ?? {}) };
        for (const [k] of moves) cur[k] = (cur[k] ?? 0) + 1;
        return { ...prev, [msgKey]: cur };
      });
    },
    []
  );

  /* THE STAGE'S OWN GROUND — the container always stands (the geometry
     needs a living element to measure against); the windows' bodies
     render only when there is something honest to show. Pure Mirror
     keeps the ground empty — the saved state simply rests (§5). */
  const showWindows =
    mirrorMode !== "pure" && !!geom && geom.nodes.length > 0;

  const openNode =
    openPanel && geom
      ? geom.nodes.find(
          (n) => n.entry.msgKey === openPanel.msgKey && n.ws.id === openPanel.wsId
        )
      : null;
  const fullOpen = fullWs && geom
    ? geom.entries.some(
        (e) =>
          e.msgKey === fullWs.msgKey &&
          e.spec.workspaces.some((w) => w.id === fullWs.wsId)
      )
    : false;

  return (
    <div ref={stageRef} className="cx-stage" data-testid="constellation-stage">
      {showWindows && (
        <>
      {/* THE LUMINOUS PATHS — thin, honest, from the very paragraph */}
      <svg
        className="cx-lines"
        width={geom.stageW}
        height={geom.stageH}
        aria-hidden="true"
      >
        {geom.nodes.map((n, i) => {
          const open =
            openPanel?.msgKey === n.entry.msgKey && openPanel?.wsId === n.ws.id;
          const dx = n.side === "right" ? 1 : -1;
          const startX = n.anchorEdgeX;
          const endX = n.x - dx * (NODE_SIZE / 2 + 2);
          const midX = startX + dx * Math.max(24, Math.abs(endX - startX) * 0.5);
          return (
            <g
              key={`${n.entry.msgKey}-${n.ws.id}-${i}`}
              opacity={open ? 0.85 : 0.5}
            >
              <path
                d={`M ${startX} ${n.anchorCenterY} C ${midX} ${n.anchorCenterY}, ${endX - dx * 20} ${n.y}, ${endX} ${n.y}`}
                className="cx-line"
                style={{ stroke: n.accent }}
              />
              <circle
                cx={startX}
                cy={n.anchorCenterY}
                r={open ? 3 : 2.2}
                className="cx-anchor-dot"
                style={{ fill: n.accent }}
              />
            </g>
          );
        })}
      </svg>

      {/* THE CRYSTAL NODES — every window's small true place */}
      {geom.nodes.map((n, i) => {
        const closed = registry
          .closedFor(`${n.entry.conversationId}:${n.entry.msgKey}`)
          .includes(n.ws.id);
        if (closed) return null;
        const open =
          openPanel?.msgKey === n.entry.msgKey && openPanel?.wsId === n.ws.id;
        return (
          <CxNode
            key={`${n.entry.msgKey}-${n.ws.id}-n${i}`}
            node={n}
            open={open}
            onOpen={() =>
              setOpenPanel((prev) =>
                prev?.msgKey === n.entry.msgKey && prev?.wsId === n.ws.id
                  ? null
                  : { msgKey: n.entry.msgKey, wsId: n.ws.id }
              )
            }
            testId={n.entry.testId ?? "cx"}
          />
        );
      })}

      {/* THE EXPANDED PANEL — one window open at a time */}
      {openNode && !fullOpen && (
        <CxPanel
          node={openNode}
          geom={geom}
          shared={sharedMap[openNode.entry.msgKey] ?? {}}
          rev={revMap[openNode.entry.msgKey] ?? {}}
          onSharedChange={(moves) => onSharedChange(openNode.entry.msgKey, moves)}
          onFull={() =>
            setFullWs({ msgKey: openNode.entry.msgKey, wsId: openNode.ws.id })
          }
          onMinimize={() => setOpenPanel(null)}
          onClose={() => {
            registry.closeWindow(
              `${openNode.entry.conversationId}:${openNode.entry.msgKey}`,
              openNode.ws.id
            );
            setOpenPanel(null);
          }}
        />
      )}
        </>
      )}

      {/* THE IMMERSIVE SHEET — its own layer, openable from the
          compact chips too (§6): never gated by the margins' mode */}
      {fullOpen && fullWs && geom && (
        <CxSheet
          msgKey={fullWs.msgKey}
          wsId={fullWs.wsId}
          geom={geom}
          shared={sharedMap[fullWs.msgKey] ?? {}}
          rev={revMap[fullWs.msgKey] ?? {}}
          onSharedChange={(moves) => onSharedChange(fullWs.msgKey, moves)}
          onMinimize={() => setFullWs(null)}
          onClose={() => {
            setFullWs(null);
            setOpenPanel(null);
          }}
        />
      )}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/*  THE INLINE CHIPS — the compact life on the small ground (§6):       */
/*  small tabs, expandable, sendable back, never over the words.        */
/* ------------------------------------------------------------------ */

function CxInlineChips({
  msgKey,
  spec,
  testId,
  closedIds,
}: {
  msgKey: string;
  spec: ConstellationSpec;
  testId?: string;
  closedIds: string[];
}) {
  const windows = spec.workspaces.filter((w) => !closedIds.includes(w.id));
  if (!windows.length) return null;
  return (
    <div
      className="mt-1.5 flex flex-wrap items-center gap-1.5"
      data-testid={`${testId ?? "cx"}-cx-chips`}
    >
      {windows.map((ws) => {
        const accent = ws.accent ?? "var(--scope-a, var(--gd, #d8b571))";
        return (
          <button
            key={ws.id}
            type="button"
            onClick={() => registry.requestOpen(msgKey, ws.id)}
            aria-label={`${ws.title} — open the window`}
            className="cx-chip"
            style={{ ["--cx-a" as string]: accent }}
          >
            <CxGlyph lens={ws.lens} className="size-3 shrink-0" />
            <span className="max-w-[120px] truncate">{ws.title}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  THE HOST — the answer's own constellation mount. Wraps the answer   */
/*  (never the words' own markup), registers with the stage, and wears  */
/*  the compact chips when the ground is small.                         */
/* ------------------------------------------------------------------ */

export function CxAnswerHost({
  msgKey,
  conversationId,
  raw,
  display,
  paraMode = "text",
  busy = false,
  onAsk,
  testId,
  className,
  children,
}: {
  msgKey: string;
  conversationId: string;
  raw: string;
  display: string;
  paraMode?: "text" | "hx";
  busy?: boolean;
  onAsk: (q: string) => void;
  testId?: string;
  className?: string;
  children: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mirrorMode = useMirrorMode();
  const spec = useMemo(() => extractConstellation(raw).spec, [raw]);
  /* the ground's mode and the windows' folded hands ride the registry */
  useSyncExternalStore(registry.subscribe, () => registry.version);

  /* the ask hand stays fresh without churning the registry */
  const onAskRef = useRef(onAsk);
  useEffect(() => {
    onAskRef.current = onAsk;
  });
  const askStable = useCallback((q: string) => onAskRef.current(q), []);

  const registered = !!spec && !busy && mirrorMode === "expanded";

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (!registered || !spec) {
      registry.remove(msgKey);
      return;
    }
    registry.add({
      msgKey,
      conversationId,
      host: el,
      spec,
      display,
      paraMode,
      onAsk: askStable,
      testId,
    });
    return () => registry.remove(msgKey);
  }, [registered, spec, display, paraMode, msgKey, conversationId, askStable, testId]);

  const closedIds = spec
    ? registry.closedFor(`${conversationId}:${msgKey}`)
    : [];

  return (
    <div
      ref={hostRef}
      className={cn("relative", className)}
      data-cx-host={registered ? msgKey : undefined}
    >
      {children}
      {registered && spec && registry.stageMode === "inline" && (
        <CxInlineChips
          msgKey={msgKey}
          spec={spec}
          testId={testId}
          closedIds={closedIds}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  THE SWITCH — one discreet constellation glyph in the crown (§5).    */
/* ------------------------------------------------------------------ */

export function ConstellationToggle({ className }: { className?: string }) {
  const mode = useMirrorMode();
  const on = mode === "expanded";
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Expanded Mirror — the constellation is on" : "Pure Mirror — words only"}
      title={on ? "Expanded Mirror — the constellation is on" : "Pure Mirror — words only"}
      data-testid="constellation-toggle"
      onClick={() => writeMirrorMode(on ? "pure" : "expanded")}
      className={cn(
        "focus-glow flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
        on
          ? "border-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_45%,transparent)] bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_12%,transparent)] text-[var(--scope-a,var(--gd,#d8b571))]"
          : "border-[var(--hairline,rgba(128,128,128,0.3))] text-muted-foreground hover:text-foreground",
        className
      )}
    >
      <Waypoints className="size-3.5" aria-hidden="true" />
    </button>
  );
}
