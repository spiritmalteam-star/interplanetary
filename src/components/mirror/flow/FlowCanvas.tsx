"use client";

/* THE FLOW CANVAS — branches drawn the way a workflow board draws them (n8n-like): a dotted field you drag and pinch, nodes with a coloured
   head and ports on their sides, and soft wires from one node's right port to the next node's left port.

   - Nodes are plain HTML (buttons inside them work as buttons); the field moves by one CSS transform written straight to the DOM, so
     dragging never re-renders React and never runs a frame loop.
   - Wires are computed from the node positions alone: a port sits at a fixed height on the node's head, so no node needs measuring.
   - "Fit" measures the drawn nodes once and frames them all; it runs on open and whenever `fitKey` changes. */

import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize, Minus, Plus } from "lucide-react";
import { useT } from "@/lib/i18n";

export interface FlowNode {
  id: string;
  x: number;
  y: number;
  /** width in field units (default 248) */
  w?: number;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  /** the head's colour */
  accent?: string;
  /** a trigger has no input port; an end has no output port */
  role?: "trigger" | "step" | "end";
  /** dim, pulsing — a node still being traced */
  waiting?: boolean;
  selected?: boolean;
  testId?: string;
  children?: ReactNode;
}

export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

const NODE_W = 248;
/** the port's height from the node's top: the middle of the head */
export const FLOW_PORT_Y = 27;
const MIN_K = 0.3;
const MAX_K = 1.8;

export function FlowCanvas({
  nodes,
  edges,
  height = 460,
  fitKey,
  flowing = false,
  testId = "flow-canvas",
  ariaLabel,
  focusId,
  focusKey,
}: {
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** the field's height in CSS pixels, or any CSS length */
  height?: number | string;
  /** when this changes, the view frames every node again */
  fitKey?: string | number;
  /** the wires carry a slow current (while an answer is on its way) */
  flowing?: boolean;
  testId?: string;
  ariaLabel?: string;
  /** FOCUS (founder, 2026-12-17): when focusKey changes, the view glides to this node at a readable size — a new answer comes to
      the eye by itself, no scrolling or pinching needed */
  focusId?: string | null;
  focusKey?: string | number;
}) {
  const t = useT();
  const viewRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 24, y: 24, k: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number; cx: number; cy: number } | null>(null);
  /* a tap (no travel) on a card focuses it — the way to move around without dragging or pinching */
  const tap = useRef<{ x: number; y: number; node: string | null; moved: boolean } | null>(null);

  const apply = useCallback(() => {
    const { x, y, k } = view.current;
    const w = worldRef.current;
    const v = viewRef.current;
    if (w) w.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    if (v) {
      v.style.backgroundPosition = `${x}px ${y}px`;
      v.style.backgroundSize = `${22 * k}px ${22 * k}px`;
    }
  }, []);

  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      const cur = view.current;
      const k = Math.min(MAX_K, Math.max(MIN_K, cur.k * factor));
      const f = k / cur.k;
      view.current = { k, x: cx - (cx - cur.x) * f, y: cy - (cy - cur.y) * f };
      apply();
    },
    [apply]
  );

  const fit = useCallback(() => {
    const v = viewRef.current;
    const w = worldRef.current;
    if (!v || !w) return;
    const els = w.querySelectorAll<HTMLElement>("[data-flow-node]");
    if (!els.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    els.forEach((el) => {
      const x = el.offsetLeft, y = el.offsetTop;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + el.offsetWidth);
      maxY = Math.max(maxY, y + el.offsetHeight);
    });
    const pad = 28;
    const vw = v.clientWidth, vh = v.clientHeight;
    const bw = maxX - minX + pad * 2, bh = maxY - minY + pad * 2;
    /* frame everything, but never so small that the words can't be read: on a phone the start of the flow is framed and the rest is a drag away */
    const k = Math.min(1, Math.max(0.55, Math.min(vw / bw, vh / bh)));
    const x = bw * k <= vw ? (vw - (maxX - minX) * k) / 2 - minX * k : pad - minX * k;
    const y = bh * k <= vh ? (vh - (maxY - minY) * k) / 2 - minY * k : pad - minY * k;
    view.current = { x, y, k };
    apply();
  }, [apply]);

  useLayoutEffect(() => {
    fit();
  }, [fit, fitKey]);

  /* a glide, not a jump: the field's transform eases to the new place, then movement is direct again */
  const glide = useCallback(() => {
    const w = worldRef.current;
    const v = viewRef.current;
    if (!w || !v) return;
    w.style.transition = "transform .45s cubic-bezier(.2,.8,.2,1)";
    v.style.transition = "background-position .45s cubic-bezier(.2,.8,.2,1), background-size .45s cubic-bezier(.2,.8,.2,1)";
    window.setTimeout(() => {
      w.style.transition = "";
      v.style.transition = "";
    }, 480);
  }, []);

  /** bring one node to the eye: centred across, its top near the top when it is taller than the view; at a size that reads */
  const focusNode = useCallback(
    (id: string) => {
      const v = viewRef.current;
      const w = worldRef.current;
      if (!v || !w) return;
      const el = w.querySelector<HTMLElement>(`[data-flow-id="${CSS.escape(id)}"]`);
      if (!el) return;
      const vw = v.clientWidth, vh = v.clientHeight;
      const k = Math.min(1.1, Math.max(0.85, Math.min(1, (vw - 32) / el.offsetWidth)));
      const nw = el.offsetWidth * k, nh = el.offsetHeight * k;
      const x = (vw - nw) / 2 - el.offsetLeft * k;
      const y = nh + 32 <= vh ? (vh - nh) / 2 - el.offsetTop * k : 20 - el.offsetTop * k;
      glide();
      view.current = { x, y, k };
      apply();
      v.dataset.focus = id;
    },
    [apply, glide]
  );

  useEffect(() => {
    if (!focusId || focusKey === undefined) return;
    /* after the new card has been laid out */
    const id = window.requestAnimationFrame(() => focusNode(focusId));
    return () => window.cancelAnimationFrame(id);
  }, [focusId, focusKey, focusNode]);

  /* step from card to card in reading order (top to bottom, left to right) without dragging */
  const step = (dir: 1 | -1) => {
    const w = worldRef.current;
    const v = viewRef.current;
    if (!w || !v) return;
    const ids = Array.from(w.querySelectorAll<HTMLElement>("[data-flow-node]"))
      .sort((a, b) => a.offsetLeft - b.offsetLeft || a.offsetTop - b.offsetTop)
      .map((el) => el.dataset.flowId ?? "");
    if (!ids.length) return;
    const at = ids.indexOf(v.dataset.focus ?? "");
    const next = ids[at < 0 ? 0 : (at + dir + ids.length) % ids.length];
    if (next) focusNode(next);
  };

  /* the wheel zooms around the cursor; it is a non-passive listener so the page behind does not scroll */
  useEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = v.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * 2) {
        zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
      } else {
        view.current = { ...view.current, x: view.current.x - e.deltaX, y: view.current.y - e.deltaY };
        apply();
      }
    };
    v.addEventListener("wheel", onWheel, { passive: false });
    return () => v.removeEventListener("wheel", onWheel);
  }, [apply, zoomAt]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    /* buttons, links and fields inside a node keep their own touch */
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select, [data-flow-no-pan]")) return;
    const v = viewRef.current;
    if (!v) return;
    v.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tap.current = pointers.current.size === 1 ? { x: e.clientX, y: e.clientY, node: (e.target as HTMLElement).closest<HTMLElement>("[data-flow-node]")?.dataset.flowId ?? null, moved: false } : null;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const r = v.getBoundingClientRect();
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.current.k, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top };
    }
    v.dataset.dragging = "true";
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    if (tap.current && Math.hypot(next.x - tap.current.x, next.y - tap.current.y) > 6) tap.current.moved = true;
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const p = pinch.current;
      zoomAt((p.k * (d / p.d)) / view.current.k, p.cx, p.cy);
      return;
    }
    view.current = { ...view.current, x: view.current.x + next.x - prev.x, y: view.current.y + next.y - prev.y };
    apply();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    const tp = tap.current;
    tap.current = null;
    if (tp && !tp.moved && tp.node && e.type === "pointerup") focusNode(tp.node);
    if (pointers.current.size < 2) pinch.current = null;
    if (!pointers.current.size && viewRef.current) delete viewRef.current.dataset.dragging;
  };

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const center = () => {
    const v = viewRef.current;
    return v ? { x: v.clientWidth / 2, y: v.clientHeight / 2 } : { x: 0, y: 0 };
  };

  return (
    <div className="fl-wrap" data-testid={testId}>
      <div
        ref={viewRef}
        className="fl-view"
        role="group"
        aria-label={ariaLabel ?? t("Branches")}
        style={{ height } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={worldRef} className="fl-world">
          <svg className="fl-wires" aria-hidden="true" data-flowing={flowing || undefined}>
            {edges.map((e) => {
              const a = byId.get(e.from);
              const b = byId.get(e.to);
              if (!a || !b) return null;
              const x1 = a.x + (a.w ?? NODE_W), y1 = a.y + FLOW_PORT_Y;
              const x2 = b.x, y2 = b.y + FLOW_PORT_Y;
              const dx = Math.max(48, (x2 - x1) / 2);
              const d = `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
              return (
                <g key={`${e.from}>${e.to}`}>
                  <path d={d} className="fl-wire" />
                  {e.label && (
                    <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" className="fl-wire__label">
                      {e.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {nodes.map((n) => (
            <section
              key={n.id}
              data-flow-node=""
              data-flow-id={n.id}
              data-testid={n.testId}
              data-waiting={n.waiting || undefined}
              data-selected={n.selected || undefined}
              className="fl-node"
              style={{ left: n.x, top: n.y, width: n.w ?? NODE_W, "--fl-accent": n.accent ?? "#e8bf72" } as CSSProperties}
            >
              {n.role !== "trigger" && <span className="fl-port fl-port--in" aria-hidden="true" />}
              {n.role !== "end" && <span className="fl-port fl-port--out" aria-hidden="true" />}
              <header className="fl-node__head">
                <span className="fl-node__icon" aria-hidden="true">{n.icon}</span>
                <span className="fl-node__titles">
                  <span className="fl-node__title">{n.title}</span>
                  {n.subtitle && <span className="fl-node__sub">{n.subtitle}</span>}
                </span>
              </header>
              {n.children && <div className="fl-node__body">{n.children}</div>}
            </section>
          ))}
        </div>
      </div>
      <div className="fl-tools" role="toolbar" aria-label={t("View")}>
        <button type="button" className="fl-tool" aria-label={t("Zoom out")} onClick={() => { const c = center(); zoomAt(1 / 1.25, c.x, c.y); }}>
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" className="fl-tool" aria-label={t("Zoom in")} onClick={() => { const c = center(); zoomAt(1.25, c.x, c.y); }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" className="fl-tool" aria-label={t("Previous card")} data-testid={`${testId}-prev`} onClick={() => step(-1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" className="fl-tool" aria-label={t("Next card")} data-testid={`${testId}-next`} onClick={() => step(1)}>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" className="fl-tool" aria-label={t("Show everything")} data-testid={`${testId}-fit`} onClick={() => { glide(); fit(); }}>
          <Maximize className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <p className="fl-hint" aria-hidden="true">{t("Touch a card to bring it close · drag to move")}</p>
    </div>
  );
}

/** a row inside a node: one touchable suggestion */
export function FlowItem({ children, onClick, disabled, testId, tag }: { children: ReactNode; onClick?: () => void; disabled?: boolean; testId?: string; tag?: string }) {
  return (
    <button type="button" className="fl-item" onClick={onClick} disabled={disabled} data-testid={testId}>
      {tag && <span className="fl-item__tag">{tag}</span>}
      <span className="fl-item__text">{children}</span>
    </button>
  );
}
