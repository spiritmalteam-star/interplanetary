"use client";

/* THE ORB'S CABLES — after a reply, a few small chips of light, each holding ONE thing, each joined to the Orb by its own thin line:
   an idea from the reply (touch: go deeper into it), a new path to ask (touch: ask it), a guiding scope (touch: open it).
   Wide screens: a column beside the Orb, the lines fanning out of its rim, never under the chat. Phones: chips stand above the Orb
   in two columns, the lines rising from its top. Chips that do not fit are left out, never cut. In light visuals nothing moves.
   No video. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ArrowUpRight, Lightbulb, Sparkle } from "lucide-react";
import { useT } from "@/lib/i18n";
import { usePerfMode } from "@/lib/perf-mode";
import { MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import type { CableKind } from "@/lib/orb/orb-profile";
import { useOrbCables } from "@/lib/orb/orb-cables-store";

const GAP = 40; // between the Orb's rim and a chip (wide screens)

interface Chip {
  id: string;
  kind: "idea" | "path" | "guide";
  text: string;
  title?: string;
  scope?: MiniMirrorKey;
  accent?: string;
  /** wide screens: 0 the column beside the Orb, 1 the column further out */
  col?: 0 | 1;
}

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
  idle,
}: {
  stageRef: RefObject<HTMLElement | null>;
  sphereRef: RefObject<HTMLElement | null>;
  accent: string;
  allowed: readonly CableKind[];
  onAsk: (question: string) => void;
  onOpenScope: (scope: MiniMirrorKey) => void;
  /** before any reply: introductions around the Orb — questions, things to create, scope doors (founder; phones too since 2026-12-14) */
  idle?: { text: string; scope?: MiniMirrorKey }[];
}) {
  const t = useT();
  const lite = usePerfMode((s) => s.lite);
  const all = useOrbCables((s) => s.cables);
  const [mode, setMode] = useState<"side" | "stack">("side");

  /* one topic per chip (stable between renders — measuring depends on it).
     Phones: two ideas, two paths, one guiding scope. WIDE SCREENS (founder): two columns on the Orb's left — the near column
     holds the reply's own ideas, paths and guide (or, before any reply, the evolving suggestions); the far column holds
     more: the reply's remaining paths, then the evolving suggestions, so the left side is always alive. */
  const wide = mode === "side";
  const chips = useMemo<Chip[]>(() => {
    const fromIdle = (list: NonNullable<typeof idle>, tag: string): Chip[] =>
      list.flatMap((x, i): Chip[] => {
        const m = x.scope ? MINI_BY_KEY[x.scope] : null;
        if (m) return [{ id: `${tag}-g${i}`, kind: "guide", text: m.name, scope: m.key, accent: m.accent }];
        return x.text ? [{ id: `${tag}-p${i}`, kind: "path", text: x.text }] : [];
      });
    const out: Chip[] = [];
    const ideas = wide ? 3 : 2;
    const paths = wide ? 6 : 2;
    for (const c of all) {
      if (!allowed.includes(c.kind)) continue;
      if (c.kind === "idea") c.points.slice(0, ideas).forEach((p, i) => out.push({ id: `${c.id}-${i}`, kind: "idea", text: p, title: c.title }));
      if (c.kind === "suggest") c.questions.slice(0, paths).forEach((q, i) => out.push({ id: `${c.id}-${i}`, kind: "path", text: q }));
      if (c.kind === "guidance" && c.scope) {
        const m = MINI_BY_KEY[c.scope as MiniMirrorKey];
        if (m) out.push({ id: c.id, kind: "guide", text: m.name, title: c.reason, scope: m.key, accent: m.accent });
      }
    }
    /* interleave so the nearest places hold different kinds */
    const order: Chip["kind"][] = wide ? ["idea", "path", "guide", "idea", "path", "idea", "path"] : ["idea", "path", "guide", "idea", "path"];
    const pool = [...out];
    const sorted: Chip[] = [];
    for (const k of order) {
      const i = pool.findIndex((c) => c.kind === k);
      if (i >= 0) sorted.push(pool.splice(i, 1)[0]);
    }
    /* phones too (founder, 2026-12-14): before any reply the introductions stand above the Orb */
    if (!wide) return (sorted.length ? [...sorted, ...pool] : fromIdle(idle ?? [], "idle")).slice(0, 5).map((c) => ({ ...c, col: 0 as const }));
    const near: Chip[] = sorted.length ? sorted : fromIdle(idle ?? [], "idle").slice(0, 7);
    const used = new Set(near.map((c) => c.text));
    const far = [...pool, ...(sorted.length ? fromIdle(idle ?? [], "more") : fromIdle(idle ?? [], "idle").slice(7))].filter((c) => {
      if (used.has(c.text)) return false;
      used.add(c.text);
      return true;
    });
    return [...near.slice(0, 7).map((c) => ({ ...c, col: 0 as const })), ...far.slice(0, 6).map((c) => ({ ...c, col: 1 as const }))];
  }, [all, allowed, wide, idle]);
  const [colW, setColW] = useState(220);
  const [wires, setWires] = useState<Wire[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pos, setPos] = useState<Record<string, { left: number; top: number }>>({});
  const els = useRef(new Map<string, HTMLElement>());

  /* measure and place; state changes only when something really moved, so measuring never feeds itself */
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const sphere = sphereRef.current;
    if (!stage || !sphere) return;
    const sr = stage.getBoundingClientRect();
    const root = stage.closest<HTMLElement>(".rc-room");
    const m: "side" | "stack" = root?.dataset.layout === "stack" ? "stack" : "side";
    setMode(m);
    setBox((b) => (b.w === sr.width && b.h === sr.height ? b : { w: sr.width, h: sr.height }));
    const or = sphere.getBoundingClientRect();
    const cx = or.left + or.width / 2 - sr.left;
    const cy = or.top + or.height / 2 - sr.top;
    const r = (Math.min(or.width, or.height) / 2) * 0.96;
    const want = m === "stack" ? Math.floor(sr.width / 2 - 16) : 220;
    setColW((w) => (w === want ? w : want));

    const next: Record<string, { left: number; top: number }> = {};
    const out: Wire[] = [];
    const wire = (id: string, ax: number, ay: number, bend: "h" | "v") => {
      const dx = ax - cx;
      const dy = ay - cy;
      const len = Math.hypot(dx, dy) || 1;
      const sx = cx + (dx / len) * r;
      const sy = cy + (dy / len) * r;
      const mx = sx + (ax - sx) * 0.5;
      const d =
        bend === "h"
          ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${mx.toFixed(1)} ${sy.toFixed(1)}, ${mx.toFixed(1)} ${ay.toFixed(1)}, ${ax.toFixed(1)} ${ay.toFixed(1)}`
          : `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${(sy + (ay - sy) * 0.55).toFixed(1)}, ${ax.toFixed(1)} ${(sy + (ay - sy) * 0.45).toFixed(1)}, ${ax.toFixed(1)} ${ay.toFixed(1)}`;
      out.push({ id, d, sx, sy, ax, ay });
    };

    const sized = chips.map((c) => ({ c, el: els.current.get(c.id) })).filter((x): x is { c: Chip; el: HTMLElement } => !!x.el);
    if (m === "side") {
      const talk = root?.querySelector(".mq-talk")?.getBoundingClientRect() ?? null;
      const leftEdge = or.left - sr.left - GAP;
      const rightStart = or.right - sr.left + GAP;
      const rightLimit = (talk ? talk.left - sr.left : sr.width) - 12;
      const near = sized.filter((x) => x.c.col !== 1);
      const far = sized.filter((x) => x.c.col === 1);
      const stack = (list: typeof sized, gap: number) => {
        const total = list.reduce((acc, x) => acc + x.el.offsetHeight + gap, -gap);
        return Math.max(84, Math.min(cy - total / 2, sr.height - 16 - total));
      };
      /* the near column, beside the Orb (what does not fit there may stand between the Orb and the chat) */
      const step = near.length > 5 ? 10 : 12;
      let y = stack(near, step);
      let yR = y;
      let nearWidth = 0;
      near.forEach(({ c, el }) => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (leftEdge - w >= 10 && y + h <= sr.height - 12) {
          next[c.id] = { left: Math.round(leftEdge - w), top: Math.round(y) };
          wire(c.id, leftEdge + 2, y + h / 2, "h");
          nearWidth = Math.max(nearWidth, w);
          y += h + step;
        } else if (rightStart + w <= rightLimit && yR + h <= sr.height - 12) {
          next[c.id] = { left: Math.round(rightStart), top: Math.round(yR) };
          wire(c.id, rightStart - 2, yR + h / 2, "h");
          yR += h + 12;
        }
      });
      /* THE FAR COLUMN (founder): further out on the left; its longer cables run from the Orb underneath the near column's
         chips (the chips are drawn above the lines) to stand where nothing else stands — a chip that would not fit is left out */
      const farEdge = leftEdge - (nearWidth || 220) - 52;
      let yF = stack(far, 12);
      far.forEach(({ c, el }) => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (farEdge - w < 10 || yF + h > sr.height - 12) return;
        next[c.id] = { left: Math.round(farEdge - w), top: Math.round(yF) };
        wire(c.id, farEdge + 2, yF + h / 2, "h");
        yF += h + 12;
      });
    } else {
      /* above the Orb: two columns, rows from the Orb upward; a chip that would rise under the header is left out */
      const top = 92; // below the profile and settings buttons, with clear space (founder, 2026-12-13)
      const bottom = or.top - sr.top - 38; // a clear band of light between the chips and the orb (no overlap with its ring)
      const yCol = { l: bottom, r: bottom };
      sized.forEach(({ c, el }, i) => {
        const side = i % 2 === 0 ? "l" : "r";
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const y = yCol[side] - h;
        if (y < top) return;
        const left = Math.max(8, side === "l" ? cx - 8 - w : cx + 8);
        next[c.id] = { left: Math.round(left), top: Math.round(y) };
        wire(c.id, left + w / 2, y + h + 1, "v");
        yCol[side] = y - 10;
      });
    }
    setPos((p) => {
      const same = Object.keys(p).length === Object.keys(next).length && Object.entries(next).every(([k, v]) => p[k]?.left === v.left && p[k]?.top === v.top);
      return same ? p : next;
    });
    setWires((prev) => (prev.length === out.length && prev.every((w, i) => w.id === out[i].id && w.d === out[i].d) ? prev : out));
  }, [chips, sphereRef, stageRef]);

  useLayoutEffect(() => {
    measure();
  }, [measure, mode, colW]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    if (sphereRef.current) ro.observe(sphereRef.current);
    const late = window.setTimeout(measure, 450);
    return () => {
      ro.disconnect();
      window.clearTimeout(late);
    };
  }, [measure, sphereRef, stageRef]);

  if (chips.length === 0) return null;

  const touch = (c: Chip) => {
    if (c.kind === "guide" && c.scope) onOpenScope(c.scope);
    else if (c.kind === "path") onAsk(c.text);
    else onAsk(t("Tell me more about: {topic}", { topic: c.text }));
  };

  return (
    <div className="oc" data-mode={mode} data-still={lite || undefined} style={{ "--oc-c": accent } as CSSProperties} data-testid="orb-cables">
      <svg className="oc-wires" width={box.w} height={box.h} viewBox={`0 0 ${box.w || 1} ${box.h || 1}`} aria-hidden="true">
        <defs>
          <filter id="oc-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" />
          </filter>
        </defs>
        {wires.map((w, i) => (
          <g key={w.id} className="oc-wire" style={{ "--oc-i": i } as CSSProperties}>
            <path d={w.d} className="oc-wire__glow" pathLength={1} filter="url(#oc-glow)" />
            <path d={w.d} className="oc-wire__line" pathLength={1} />
            <circle cx={w.sx} cy={w.sy} r={2.6} className="oc-wire__node" />
            <circle cx={w.ax} cy={w.ay} r={2.2} className="oc-wire__end" />
          </g>
        ))}
      </svg>
      {chips.map((c, i) => {
        const p = pos[c.id];
        return (
          <button
            key={c.id}
            type="button"
            ref={(el) => {
              if (el) els.current.set(c.id, el);
              else els.current.delete(c.id);
            }}
            className={`oc-chip oc-chip--${c.kind}`}
            data-col={c.col === 1 ? "far" : undefined}
            style={{ "--oc-i": i, "--oc-to": c.accent, maxWidth: colW, left: p?.left ?? 0, top: p?.top ?? 0, visibility: p ? "visible" : "hidden" } as CSSProperties}
            title={c.title ?? c.text}
            onClick={() => touch(c)}
            data-testid={`oc-${c.kind}`}
          >
            {c.kind === "idea" ? (
              <Lightbulb className="oc-chip__ico" aria-hidden="true" />
            ) : c.kind === "path" ? (
              <ArrowUpRight className="oc-chip__ico" aria-hidden="true" />
            ) : (
              <span className="oc-chip__dot" aria-hidden="true" />
            )}
            <span className="oc-chip__text">{c.kind === "guide" ? t("Open {scope}", { scope: t(c.text) }) : c.text}</span>
            {c.kind === "guide" && <Sparkle className="oc-chip__ico oc-chip__ico--end" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
