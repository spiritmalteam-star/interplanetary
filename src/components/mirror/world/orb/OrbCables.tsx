"use client";

/* THE ORB'S CABLES — thin lines of light leave the Orb's edge and open small panels beside it: the heart of the reply (an idea
   card), new paths to ask, and a guiding line to a scope that sees the subject more closely. The Orb itself is never touched: the
   lines start at its rim and the panels sit in the free space around it. On a narrow screen the panels become one row under the
   Orb, without lines. In light visuals nothing moves: the lines simply stand. No video. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ArrowRight, Lightbulb, Route, Sparkle, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { usePerfMode } from "@/lib/perf-mode";
import { MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import type { Cable } from "@/lib/orb/cables";
import type { CableKind } from "@/lib/orb/orb-profile";
import { useOrbCables } from "@/lib/orb/orb-cables-store";

const MAX_PANELS = 4;
const GAP = 46; // between the Orb's rim and a panel

interface Wire {
  id: string;
  d: string;
  sx: number;
  sy: number;
  ax: number;
  ay: number;
}

export function OrbCables({
  stageRef,
  sphereRef,
  accent,
  allowed,
  onAsk,
  onOpenScope,
}: {
  stageRef: RefObject<HTMLElement | null>;
  sphereRef: RefObject<HTMLElement | null>;
  accent: string;
  allowed: readonly CableKind[];
  onAsk: (question: string) => void;
  onOpenScope: (scope: MiniMirrorKey) => void;
}) {
  const t = useT();
  const lite = usePerfMode((s) => s.lite);
  const all = useOrbCables((s) => s.cables);
  const close = useOrbCables((s) => s.close);
  /* stable between renders: the measuring below depends on it (a fresh array every render looped forever — the #122 crash) */
  const cables = useMemo(() => all.filter((c) => allowed.includes(c.kind)).slice(0, MAX_PANELS), [all, allowed]);

  const [wide, setWide] = useState(false);
  const [wires, setWires] = useState<Wire[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pos, setPos] = useState<Record<string, { left: number; top: number }>>({});
  const panels = useRef(new Map<string, HTMLElement>());

  /* measure and place. In the hall's "side" layout the panels stand in a column left of the Orb (then right of it, if the space before
     the chat allows), each with a curve from the Orb's rim. In "stack" (phones) they are one scrolling row above the Orb, no curves.
     State is only set when something really changed, so measuring can never feed itself. */
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const sphere = sphereRef.current;
    if (!stage) return;
    const sr = stage.getBoundingClientRect();
    const root = stage.closest<HTMLElement>(".rc-room");
    const side = root?.dataset.layout === "side";
    setWide(side);
    setBox((b) => (b.w === sr.width && b.h === sr.height ? b : { w: sr.width, h: sr.height }));
    if (!side || !sphere) {
      setWires((w) => (w.length === 0 ? w : []));
      setPos((p) => (Object.keys(p).length === 0 ? p : {}));
      return;
    }
    const or = sphere.getBoundingClientRect();
    const talk = root?.querySelector(".mq-talk")?.getBoundingClientRect() ?? null;
    const leftEdge = or.left - sr.left - GAP;
    const rightStart = or.right - sr.left + GAP;
    const rightLimit = (talk ? talk.left - sr.left : sr.width) - 14;
    const top0 = Math.max(78, or.top - sr.top - 6);
    const bottomLimit = sr.height - 16;
    const cx = or.left + or.width / 2 - sr.left;
    const cy = or.top + or.height / 2 - sr.top;
    const r = (Math.min(or.width, or.height) / 2) * 0.96;
    const next: Record<string, { left: number; top: number }> = {};
    const out: Wire[] = [];
    let yL = top0;
    let yR = top0;
    for (const c of cables) {
      const el = panels.current.get(c.id);
      if (!el) continue;
      const pw = el.offsetWidth;
      const ph = el.offsetHeight;
      const canL = leftEdge - pw >= 12 && yL + ph <= bottomLimit;
      const canR = rightStart + pw <= rightLimit && yR + ph <= bottomLimit;
      let left: number;
      let top: number;
      if (canL || (!canR && leftEdge - pw >= 12)) {
        left = leftEdge - pw;
        top = yL;
        yL += ph + 14;
      } else if (canR) {
        left = rightStart;
        top = yR;
        yR += ph + 14;
      } else continue;
      next[c.id] = { left: Math.round(left), top: Math.round(top) };
      const onLeft = left + pw <= cx;
      const ax = onLeft ? left + pw + 2 : left - 2;
      const ay = top + Math.min(28, ph / 2);
      const dx = ax - cx;
      const dy = ay - cy;
      const len = Math.hypot(dx, dy) || 1;
      const sx = cx + (dx / len) * r;
      const sy = cy + (dy / len) * r;
      const pull = Math.abs(ax - sx) * 0.55;
      const c1x = sx + (onLeft ? -pull : pull) * 0.6;
      const c2x = ax + (onLeft ? pull : -pull);
      out.push({ id: c.id, d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${sy.toFixed(1)}, ${c2x.toFixed(1)} ${ay.toFixed(1)}, ${ax.toFixed(1)} ${ay.toFixed(1)}`, sx, sy, ax, ay });
    }
    setPos((p) => {
      const same = Object.keys(p).length === Object.keys(next).length && Object.entries(next).every(([k, v]) => p[k]?.left === v.left && p[k]?.top === v.top);
      return same ? p : next;
    });
    setWires((prev) => (prev.length === out.length && prev.every((w, i) => w.id === out[i].id && w.d === out[i].d) ? prev : out));
  }, [cables, sphereRef, stageRef]);

  useLayoutEffect(() => {
    measure();
  }, [measure, wide]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    if (sphereRef.current) ro.observe(sphereRef.current);
    /* the panels settle (fonts, slide-in) a moment after they mount */
    const late = window.setTimeout(measure, 450);
    return () => {
      ro.disconnect();
      window.clearTimeout(late);
    };
  }, [measure, sphereRef, stageRef]);

  if (cables.length === 0) return null;

  const style = { "--oc-c": accent } as CSSProperties;

  const body = (c: Cable) => {
    switch (c.kind) {
      case "idea":
        return (
          <>
            <h3 className="oc-title">{c.title}</h3>
            <ul className="oc-points">
              {c.points.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </>
        );
      case "suggest":
        return (
          <div className="oc-paths">
            {c.questions.map((q) => (
              <button key={q} type="button" className="oc-path" onClick={() => onAsk(q)} data-testid="oc-path">
                <span>{q}</span>
                <ArrowRight className="oc-path__go" aria-hidden="true" />
              </button>
            ))}
          </div>
        );
      case "guidance": {
        const m = c.scope ? MINI_BY_KEY[c.scope as MiniMirrorKey] : null;
        if (!m) return null;
        return (
          <>
            <p className="oc-reason">{c.reason}</p>
            <div className="oc-actions">
              <button type="button" className="oc-go" style={{ "--oc-to": m.accent } as CSSProperties} onClick={() => onOpenScope(m.key)} data-testid="oc-open-scope">
                <span className="oc-go__dot" aria-hidden="true" />
                {t("Open {scope}", { scope: t(m.name) })}
              </button>
              <button type="button" className="oc-stay" onClick={() => close(c.id)}>
                {t("Stay here")}
              </button>
            </div>
          </>
        );
      }
      default:
        return null;
    }
  };

  const label = (c: Cable) =>
    c.kind === "idea" ? (
      <>
        <Lightbulb className="oc-kind__ico" aria-hidden="true" />
        {t("Idea")}
      </>
    ) : c.kind === "suggest" ? (
      <>
        <Route className="oc-kind__ico" aria-hidden="true" />
        {t("New paths")}
      </>
    ) : (
      <>
        <Sparkle className="oc-kind__ico" aria-hidden="true" />
        {t("Guidance")}
      </>
    );

  return (
    <div className="oc" data-wide={wide || undefined} data-still={lite || undefined} style={style} data-testid="orb-cables">
      {wide && (
        <svg className="oc-wires" width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
          <defs>
            <filter id="oc-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>
          {wires.map((w, i) => (
            <g key={w.id} className="oc-wire" style={{ "--oc-i": i } as CSSProperties}>
              <path d={w.d} className="oc-wire__glow" pathLength={1} filter="url(#oc-glow)" />
              <path d={w.d} className="oc-wire__line" pathLength={1} />
              <circle cx={w.sx} cy={w.sy} r={3} className="oc-wire__node" />
              <circle cx={w.ax} cy={w.ay} r={2.4} className="oc-wire__end" />
            </g>
          ))}
        </svg>
      )}
      <div className="oc-panels">
        {cables.map((c, i) => (
          <section
            key={c.id}
            ref={(el) => {
              if (el) panels.current.set(c.id, el);
              else panels.current.delete(c.id);
            }}
            className={`oc-panel oc-panel--${c.kind}`}
            style={
              (wide
                ? { "--oc-i": i, left: pos[c.id]?.left ?? 0, top: pos[c.id]?.top ?? 0, visibility: pos[c.id] ? "visible" : "hidden" }
                : { "--oc-i": i }) as CSSProperties
            }
            aria-label={c.kind === "idea" ? c.title : undefined}
          >
            <header className="oc-kind">
              {label(c)}
              <button type="button" className="oc-x" onClick={() => close(c.id)} aria-label={t("Close the cable")}>
                <X aria-hidden="true" />
              </button>
            </header>
            {body(c)}
          </section>
        ))}
      </div>
    </div>
  );
}
