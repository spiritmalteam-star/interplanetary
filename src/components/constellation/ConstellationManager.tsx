"use client";

/* ------------------------------------------------------------------ */
/*  THE CONSTELLATION'S ORCHESTRATOR — one answer, its outward lives.   */
/*                                                                     */
/*  (Mirror Constellation §1–§7). One manager rides one answer: it     */
/*  lifts the composition the answer carries, and when the visitor     */
/*  chose the Expanded Mirror it raises the workspaces:                */
/*    · WIDE screens — miniature cards float OUTSIDE the chat frame,   */
/*      never outside the website's borders, connected to the exact    */
/*      passages they illuminate by thin luminous pathways.            */
/*    · NARROW screens — the same expressions become a discreet        */
/*      in-flow dock of compact nodes beneath the answer, opening      */
/*      into a dedicated immersive sheet. No horizontal overflow,      */
/*      no overlapping controls, no lost conversation position.        */
/*  Only the LAST answer's constellation in the reading owns the       */
/*  floating layer — earlier turns keep their compact dock, their      */
/*  state standing untouched.                                          */
/*                                                                     */
/*  The visitor's ONE discreet choice — Pure Mirror — silences every   */
/*  outward expression without deleting any saved state (§5).          */
/* ------------------------------------------------------------------ */

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  extractConstellation,
  matchAnchor,
  type ConstellationWorkspace,
} from "@/lib/vessel/constellation";
import {
  EMPTY_SHARED,
  getSharedValues,
  queueConstellationTouch,
  readConstellationMode,
  setSharedParam,
  subscribeConstellationMode,
  subscribeShared,
} from "@/lib/vessel/constellation-state";
import type { VesselEvent } from "@/lib/vessel/spec";
import { ConnectionLayer, type ConstellationLink } from "./ConnectionLayer";
import { ConstellationAnchorsContext } from "./ConstellationAnswer";
import { LensGlyph, MiniWorkspace } from "./MiniWorkspace";

/* ---------- the geometry's quiet constants ---------- */
const CARD_W = 208;
const CARD_H = 148;
const PANEL_W = 404;
const PANEL_H = 540;
const GAP = 12;
const EDGE = 10;
const TOP_SAFE = 76;

/* ---------- who owns the floating layer — the LAST in the reading ---------- */

const owners = new Map<string, HTMLElement>();
const ownerListeners = new Set<() => void>();

function claimOwner(key: string, el: HTMLElement): void {
  owners.set(key, el);
  for (const fn of ownerListeners) fn();
}

function releaseOwner(key: string): void {
  if (owners.delete(key)) {
    for (const fn of ownerListeners) fn();
  }
}

const subscribeOwners = (fn: () => void): (() => void) => {
  ownerListeners.add(fn);
  return () => {
    ownerListeners.delete(fn);
  };
};

function lastOwnerKey(): string | null {
  let best: { key: string; el: HTMLElement } | null = null;
  for (const [key, el] of owners) {
    if (!best || !!(best.el.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      best = { key, el };
    }
  }
  return best?.key ?? null;
}

function useIsLayerOwner(key: string, enabled: boolean): boolean {
  /* the last claim in the reading, read straight from the registry —
     a snapshot the external store itself holds, no effect required */
  const lastKey = useSyncExternalStore(
    subscribeOwners,
    () => (enabled ? lastOwnerKey() : null),
    () => null
  );
  const owns = !!lastKey && lastKey === key;
  /* THE HARD FLOOR — a stale floating layer can never survive: while
     the manager believes it owns the sky, a slow pulse re-reads the
     registry DIRECTLY and, on any mismatch, forces the layer down by
     its own state — no notification can be missed, no race can leave
     a second constellation floating (the reading has one sky) */
  const [forcedDown, setForcedDown] = useState(false);
  const [, bump] = useState(0);
  useEffect(() => {
    if (!owns) {
      /* the floor resets one frame after ownership legitimately returns */
      const id = requestAnimationFrame(() => setForcedDown(false));
      return () => cancelAnimationFrame(id);
    }
    const id = window.setInterval(() => {
      if (lastOwnerKey() !== key) {
        setForcedDown(true);
        bump((n) => n + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [owns, key]);
  return owns && !forcedDown;
}

/* ---------- the geometry of one expression ---------- */

interface WsGeom {
  id: string;
  index: number;
  side: "left" | "right";
  /** card top-left, layer coordinates */
  x: number;
  y: number;
  /** the passage point the line leaves from */
  ax: number;
  ay: number;
  /** the card point the line lands on */
  bx: number;
  by: number;
}

export interface ConstellationManagerProps {
  /** the RAW answer text — fences and all — lifted here, never shown */
  text: string;
  /** the vessel storage scope of this message (persistence ground) */
  scope: string;
  /** the conversation identity — touches ride its next words */
  conversationId?: string;
  /** the answer element itself — rendered unchanged, passages marked */
  children: ReactNode;
  /** the wrapper's classes (the flex child the answer used to be) */
  wrapClassName?: string;
  /** the quiet continuation hand inside a workspace */
  onAsk?: (prompt: string) => void;
  testId?: string;
}

function ConstellationManagerImpl({
  text,
  scope,
  conversationId,
  children,
  wrapClassName,
  onAsk,
  testId,
}: ConstellationManagerProps) {
  const view = useMemo(() => extractConstellation(text), [text]);
  const wss = view.constellation?.workspaces ?? [];
  const mode = useSyncExternalStore(subscribeConstellationMode, readConstellationMode, () => "expanded" as ReturnType<typeof readConstellationMode>);
  const [mounted, setMounted] = useState(false);
  const [geoms, setGeoms] = useState<WsGeom[]>([]);
  const [dockMode, setDockMode] = useState(true);
  const [layerSize, setLayerSize] = useState({ w: 0, h: 0 });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  const hasConstellation = wss.length > 0;
  const expandedMode = mode === "expanded";
  const active = mounted && expandedMode && hasConstellation;

  useEffect(() => {
    /* the first client paint — portals may only stand on the client;
       settled one frame after the effect, never synchronously */
    const id = requestAnimationFrame(() => setMounted(true));
    return () => {
      cancelAnimationFrame(id);
      setMounted(false);
    };
  }, []);

  /* the layer-owner claim — one floating constellation per reading.
     THE INSTANCE'S OWN NAME: two surfaces may show the same answer
     (the realm's page thread and the zoom's room thread share one
     conversation) — each manager claims under its OWN instance id, so
     the document-last arbitration always sees two distinct claims. */
  const uid = useId();
  const ownerKey = `${scope}:${uid}:${hasConstellation ? "c" : "p"}`;
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !hasConstellation) return;
    claimOwner(ownerKey, el);
    return () => releaseOwner(ownerKey);
  }, [ownerKey, hasConstellation]);
  const isOwner = useIsLayerOwner(ownerKey, mounted && hasConstellation);
  /* the owner alone floats wide; narrow screens dock; every other
     answer carrying a composition keeps its own discreet dock */
  const floats = active && isOwner;
  const useDock = !floats || dockMode;

  /* the shared breath — one subscription for the whole composition */
  const shared = useSyncExternalStore(
    useCallback((cb: () => void) => subscribeShared(scope, cb), [scope]),
    useCallback(() => (scope ? getSharedValues(scope) : EMPTY_SHARED), [scope]),
    () => EMPTY_SHARED
  );

  /* ---------- measuring: passages, sides, stacking, borders ---------- */

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap || !hasConstellation) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setLayerSize({ w: vw, h: vh });
    const wr = wrap.getBoundingClientRect();
    const leftGutter = wr.left;
    const rightGutter = vw - wr.right;
    const fits = (g: number) => g >= CARD_W + 32;
    const wide = fits(leftGutter) || fits(rightGutter);
    if (!wide) {
      setDockMode(true);
      setGeoms([]);
      return;
    }
    setDockMode(false);
    const anchorEls = Array.from(wrap.querySelectorAll<HTMLElement>("[data-const-anchor]"));
    const paraEls = Array.from(wrap.querySelectorAll<HTMLElement>("[data-const-para], .hx-para-text"));
    const paraTexts = paraEls.map((el) => el.textContent ?? "");
    const next: WsGeom[] = [];
    const used: { side: "left" | "right"; y0: number; y1: number }[] = [];
    const pushFree = (side: "left" | "right", y: number): number => {
      let out = y;
      for (const u of used) {
        if (u.side === side && out < u.y1 + GAP && out + CARD_H > u.y0) out = u.y1 + GAP;
      }
      return out;
    };
    wss.forEach((ws, i) => {
      let side: "left" | "right" = i % 2 === 0 ? "right" : "left";
      const rightFits = fits(rightGutter);
      const leftFits = fits(leftGutter);
      if (side === "right" && !rightFits && leftFits) side = "left";
      if (side === "left" && !leftFits && rightFits) side = "right";
      const x =
        side === "right"
          ? Math.min(vw - EDGE - CARD_W, wr.right + 16)
          : Math.max(EDGE, wr.left - 16 - CARD_W);
      /* the passage: the marked element, or the honest fallback */
      let ay: number | null = null;
      let ax: number | null = null;
      const marked = anchorEls.find((e) =>
        (e.getAttribute("data-const-anchor") ?? "").split(" ").includes(ws.id)
      );
      if (marked) {
        const r = marked.getBoundingClientRect();
        ay = r.top + Math.min(26, Math.max(10, r.height / 2));
        ax = side === "right" ? r.right : r.left;
      } else if (ws.anchor) {
        const pi = matchAnchor(paraTexts, ws.anchor);
        if (pi >= 0 && paraEls[pi]) {
          const r = paraEls[pi].getBoundingClientRect();
          ay = r.top + Math.min(26, Math.max(10, r.height / 2));
          ax = side === "right" ? r.right : r.left;
        }
      }
      if (ay === null) ay = wr.top + 20;
      if (ax === null) ax = side === "right" ? wr.right : wr.left;
      let y = pushFree(side, ay - 30);
      y = Math.min(vh - CARD_H - EDGE, Math.max(TOP_SAFE, y));
      y = pushFree(side, y);
      used.push({ side, y0: y, y1: y + CARD_H });
      const bx = side === "right" ? x : x + CARD_W;
      const by = y + 26;
      next.push({ id: ws.id, index: i, side, x, y, ax, ay, bx, by });
    });
    setGeoms(next);
  }, [hasConstellation, wss]);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      measure();
    });
  }, [measure]);

  useEffect(() => {
    if (!floats) return;
    scheduleMeasure();
    const onScroll = () => scheduleMeasure();
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    const ro = new ResizeObserver(scheduleMeasure);
    if (wrapRef.current) ro.observe(wrapRef.current);
    const t = window.setTimeout(measure, 260);
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", onScroll);
      ro.disconnect();
      window.clearTimeout(t);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [floats, measure, scheduleMeasure]);

  /* ---------- the hands ---------- */

  const handleEvent = useCallback(
    (wsId: string) => (ev: VesselEvent) => {
      if (conversationId) queueConstellationTouch(conversationId, { workspaceId: wsId, event: ev });
    },
    [conversationId]
  );
  const handleSharedChange = useCallback(
    (param: string, value: number | string | boolean) => {
      if (scope) setSharedParam(scope, param, value);
    },
    [scope]
  );
  const dismiss = useCallback((id: string) => {
    setDismissed((d) => (d.includes(id) ? d : [...d, id]));
    setExpandedId((cur) => (cur === id ? null : cur));
    setFullscreen(false);
  }, []);
  const restore = useCallback((id: string) => {
    setDismissed((d) => d.filter((x) => x !== id));
    scheduleMeasure();
  }, [scheduleMeasure]);

  /* ---------- render ---------- */

  const anchors = useMemo(
    () => wss.map((w) => ({ id: w.id, quote: w.anchor })),
    [wss]
  );

  const body = (
    <ConstellationAnchorsContext.Provider value={anchors}>
      {children}
    </ConstellationAnchorsContext.Provider>
  );

  if (!active) {
    /* the words stand exactly as they always stood */
    return (
      <div ref={wrapRef} className={wrapClassName ?? "const-answer-wrap"}>
        {body}
      </div>
    );
  }

  const visible = wss.filter((w) => !dismissed.includes(w.id));
  const hidden = wss.filter((w) => dismissed.includes(w.id));
  const expandedWs: ConstellationWorkspace | null =
    (expandedId && wss.find((w) => w.id === expandedId)) || null;
  const links: ConstellationLink[] = geoms
    .filter((g) => !dismissed.includes(g.id))
    .map((g) => ({
      id: g.id,
      ax: g.ax,
      ay: g.ay,
      bx: g.bx,
      by: g.by,
      side: g.side,
      active: g.id === expandedId,
    }));

  const wsProps = (ws: ConstellationWorkspace) => ({
    ws,
    storageScope: `${scope}:${ws.id}`,
    shared,
    onSharedChange: handleSharedChange,
    onEvent: handleEvent(ws.id),
    onAsk,
    testId: testId ? `${testId}-ws-${ws.id}` : `const-ws-${ws.id}`,
  });

  const layer =
    floats && !dockMode
      ? createPortal(
          <div className="const-layer">
            {/* the pathways — drawn first, beneath every card */}
            <ConnectionLayer links={links} width={layerSize.w} height={layerSize.h} />
          {/* the miniature cards, each at its passage's side */}
          {geoms
            .filter((g) => !dismissed.includes(g.id) && g.id !== expandedId)
            .map((g) => {
              const ws = wss.find((w) => w.id === g.id);
              if (!ws) return null;
              return (
                <div
                  key={g.id}
                  className="const-slot"
                  style={{ left: g.x, top: g.y, width: CARD_W }}
                >
                  <MiniWorkspace
                    {...wsProps(ws)}
                    expanded={false}
                    fullscreen={false}
                    onExpand={() => {
                      setFullscreen(false);
                      setExpandedId(g.id);
                    }}
                    onMinimize={() => setExpandedId(null)}
                    onFullscreenToggle={() => setFullscreen((f) => !f)}
                    onDismiss={() => dismiss(g.id)}
                  />
                </div>
              );
            })}
          {/* the expanded panel — immersive, conversation untouched beneath */}
          {expandedWs &&
            (() => {
              const g = geoms.find((x) => x.id === expandedWs.id);
              const side = g?.side ?? "right";
              const px =
                fullscreen
                  ? Math.max(EDGE, (layerSize.w - Math.min(940, layerSize.w * 0.94)) / 2)
                  : side === "right"
                    ? Math.min(layerSize.w - EDGE - PANEL_W, Math.max(EDGE, (g?.x ?? 0)))
                    : Math.max(EDGE, Math.min((g?.x ?? 0) + CARD_W - PANEL_W, layerSize.w - EDGE - PANEL_W));
              const py = fullscreen
                ? Math.max(EDGE, (layerSize.h - Math.min(700, layerSize.h * 0.8)) / 2)
                : Math.min(layerSize.h - PANEL_H - EDGE, Math.max(TOP_SAFE, (g?.y ?? TOP_SAFE) - 30));
              return (
                <div
                  className="const-slot const-slot-panel"
                  style={
                    fullscreen
                      ? undefined
                      : { left: px, top: py, width: PANEL_W, maxHeight: Math.min(PANEL_H, layerSize.h - TOP_SAFE - EDGE * 2) }
                  }
                >
                  <MiniWorkspace
                    {...wsProps(expandedWs)}
                    expanded
                    fullscreen={fullscreen}
                    onExpand={() => undefined}
                    onMinimize={() => {
                      setExpandedId(null);
                      setFullscreen(false);
                    }}
                    onFullscreenToggle={() => setFullscreen((f) => !f)}
                    onDismiss={() => dismiss(expandedWs.id)}
                  />
                </div>
              );
            })()}
          {hidden.length > 0 && (
            <div className="const-tray" role="list" aria-label="Dismissed expressions">
              {hidden.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  className="const-tray-chip"
                  role="listitem"
                  onClick={() => restore(ws.id)}
                  aria-label={`Restore ${ws.title}`}
                  data-testid={testId ? `${testId}-restore-${ws.id}` : undefined}
                >
                  <LensGlyph lens={ws.lens} />
                  <span>{ws.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )
    : null;

  const dock = active && useDock && visible.length > 0 && (
    <div className="const-dock" role="group" aria-label="Supplementary expressions" data-testid={testId ? `${testId}-dock` : undefined}>
      <span className="const-dock-label">
        <LensGlyph lens="composition" />
      </span>
      <div className="const-dock-row">
        {visible.map((ws) => (
          <button
            key={ws.id}
            type="button"
            className="const-dock-chip"
            onClick={() => {
              setFullscreen(false);
              setExpandedId(ws.id);
            }}
            aria-haspopup="dialog"
            data-testid={testId ? `${testId}-chip-${ws.id}` : undefined}
          >
            <LensGlyph lens={ws.lens} />
            <span className="const-dock-chiptext">{ws.title}</span>
          </button>
        ))}
        {hidden.map((ws) => (
          <button
            key={ws.id}
            type="button"
            className="const-dock-chip const-dock-chip-off"
            onClick={() => restore(ws.id)}
            aria-label={`Restore ${ws.title}`}
          >
            <LensGlyph lens={ws.lens} />
            <span className="const-dock-chiptext">{ws.title}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const sheet =
    active && expandedWs && useDock
      ? createPortal(
          <div className="const-sheet-backdrop" onClick={() => { setExpandedId(null); setFullscreen(false); }}>
            <div className="const-sheet-inner" onClick={(e) => e.stopPropagation()}>
              <MiniWorkspace
                {...wsProps(expandedWs)}
                expanded
                fullscreen={false}
                sheet
                onExpand={() => undefined}
                onMinimize={() => {
                  setExpandedId(null);
                  setFullscreen(false);
                }}
                onFullscreenToggle={() => undefined}
                onDismiss={() => dismiss(expandedWs.id)}
              />
            </div>
          </div>,
          document.body
        )
      : null;

  /* ONE constant tree — the answer's own wrapper never remounts
     (a replaying reveal is a broken reading); the dock stands INSIDE
     the wrapper (it must never compete with the answer inside a flex
     row), the layer and the sheet as portals above everything. */
  return (
    <>
      <div ref={wrapRef} className={wrapClassName ?? "const-answer-wrap"}>
        {body}
        {dock}
      </div>
      {layer}
      {sheet}
    </>
  );
}

export const ConstellationManager = memo(ConstellationManagerImpl);
