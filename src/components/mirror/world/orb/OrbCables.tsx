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
import { layoutChips } from "@/lib/orb/cable-layout";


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
    const order: Chip["kind"][] = ["idea", "path", "guide", "idea", "path", "idea", "path", "path", "path"];
    const pool = [...out];
    const sorted: Chip[] = [];
    for (const k of order) {
      const i = pool.findIndex((c) => c.kind === k);
      if (i >= 0) sorted.push(pool.splice(i, 1)[0]);
    }
    /* MORE CABLES (founder, 2026-12-17): the reply's own chips first, then the evolving suggestions and the guides to fill
       the free space — twice as many on wide screens, on the side away from the chat; on tablets and phones as many as the
       free space around the ring holds. The layout leaves out whatever does not fit, never overlapping anything. */
    const extra = sorted.length ? [...pool, ...fromIdle(idle ?? [], "more")] : fromIdle(idle ?? [], "idle");
    const used = new Set<string>();
    const list = [...sorted, ...extra].filter((c) => {
      if (used.has(c.text)) return false;
      used.add(c.text);
      return true;
    });
    return list.slice(0, wide ? 26 : 12);
  }, [all, allowed, wide, idle]);
  const [colW, setColW] = useState(220);
  const [wires, setWires] = useState<Wire[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [ringOpen, setRingOpen] = useState(false);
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
    const want = m === "stack" ? Math.min(220, Math.floor(sr.width / 2 - 20)) : 210; // a chip and its edge margin fit beside the centre line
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
    /* THE KEEP-OUT CIRCLE (founder, 2026-12-17): the Orb and its whole ring of focused Mirrors, open or closed, plus a clear
       margin — no chip ever stands on an orb or its name */
    const probe = root?.querySelector(".mm-ring-probe")?.getBoundingClientRect() ?? null;
    const ringR = probe && probe.width > 0 ? probe.width / 2 + Math.hypot(probe.left + probe.width / 2 - (or.left + or.width / 2), probe.top - (or.top + or.height / 2)) : 0;
    /* wide screens keep the ring's room always (it opens beside the chips, never on them); tablets and phones have too little
       room to keep it while it is closed — there the chips step out of its way when it opens */
    const ringOpen = !!root?.querySelector(".mm-ring");
    const keep = m === "side" || ringOpen ? Math.max(r, ringR) : r;
    const rel = (b: DOMRect, pad: number) => ({ left: b.left - sr.left - pad, top: b.top - sr.top - pad, width: b.width + pad * 2, height: b.height + pad * 2 });
    const obstacles = Array.from(root?.querySelectorAll<HTMLElement>(".mm-scope, .mm-rest, .mq-state") ?? [])
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0)
      .map((b) => rel(b, 10));
    const talk = m === "side" ? root?.querySelector(".mq-talk")?.getBoundingClientRect() ?? null : null;
    const placed = layoutChips(
      sized.map(({ c, el }) => ({ id: c.id, w: el.offsetWidth, h: el.offsetHeight })),
      {
        mode: m,
        width: sr.width,
        height: sr.height,
        cx,
        cy,
        radius: keep,
        gap: m === "side" ? 26 : 16,
        top: m === "side" ? 84 : 92,
        bottom: sr.height - (m === "side" ? 16 : 12),
        chatLeft: talk ? talk.left - sr.left : undefined,
        obstacles,
        colW: want,
        vGap: m === "side" ? 10 : 8,
      }
    );
    for (const p of placed) {
      next[p.id] = { left: p.left, top: p.top };
      wire(p.id, p.ax, p.ay, p.bend);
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
    /* the ring opening or closing: the suggestions step away while the spheres are chosen from (founder, 2026-12-17), and are
       laid out again when it closes */
    const stack = sphereRef.current?.closest(".mm-orb__stack");
    const ringNow = () => setRingOpen(!!stack?.querySelector(".mm-ring"));
    ringNow();
    const mo = stack && typeof MutationObserver !== "undefined" ? new MutationObserver(() => { ringNow(); window.requestAnimationFrame(measure); }) : null;
    if (stack && mo) mo.observe(stack, { childList: true });
    return () => {
      mo?.disconnect();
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
    <div className="oc" data-mode={mode} data-still={lite || undefined} data-away={ringOpen || undefined} aria-hidden={ringOpen || undefined} style={{ "--oc-c": accent } as CSSProperties} data-testid="orb-cables">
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
