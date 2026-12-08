"use client";

/* ------------------------------------------------------------------ */
/*  THE WORKSPACE'S PREVIEW — a beautiful miniature of an instrument.   */
/*                                                                     */
/*  (Mirror Constellation §3): "beautiful miniature visual previews".  */
/*  One tiny, quiet vignette per vessel kind — drawn as light SVG,     */
/*  non-interactive, bounded DOM (≤ ~60 elements), the instrument's    */
/*  SHAPE readable at a glance: a slider's rail, a diagram's stars,    */
/*  a palette's pearls. Nothing here is the real instrument; the real  */
/*  one stands when the workspace is opened.                           */
/* ------------------------------------------------------------------ */

import { memo } from "react";
import type { VesselSpec } from "@/lib/vessel/spec";

const SPECTRAL = "var(--scope-a, var(--gd, #d8b571))";

/* deterministic pseudo-random from an id — stable miniatures */
function seedOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

function W({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 100 44" className="const-preview-svg" preserveAspectRatio="none" aria-hidden="true">
      {children}
    </svg>
  );
}

function PreviewBody({ spec }: { spec: VesselSpec }) {
  const seed = seedOf(spec.title ?? spec.kind);
  switch (spec.kind) {
    case "slider": {
      const n = Math.min(3, spec.items.length);
      return (
        <W>
          {Array.from({ length: n }, (_, i) => {
            const it = spec.items[i];
            const y = 10 + i * 12;
            const frac = (it.value - it.min) / Math.max(1e-6, it.max - it.min);
            const x = 8 + frac * 84;
            return (
              <g key={it.id}>
                <line x1="8" y1={y} x2="92" y2={y} stroke={SPECTRAL} strokeOpacity="0.22" strokeWidth="1.4" strokeLinecap="round" />
                <circle cx={x} cy={y} r="3" fill={SPECTRAL} fillOpacity="0.9" />
              </g>
            );
          })}
        </W>
      );
    }
    case "diagram": {
      const nodes = spec.nodes.slice(0, 8);
      const byId = new Map(nodes.map((n) => [n.id, n]));
      return (
        <W>
          {spec.edges.slice(0, 12).map((e, i) => {
            const a = byId.get(e.from);
            const b = byId.get(e.to);
            if (!a || !b) return null;
            return <line key={i} x1={a.x} y1={(a.y / 100) * 44} x2={b.x} y2={(b.y / 100) * 44} stroke={SPECTRAL} strokeOpacity="0.35" strokeWidth="0.7" />;
          })}
          {nodes.map((n) => (
            <circle key={n.id} cx={n.x} cy={(n.y / 100) * 44} r="2.6" fill={SPECTRAL} fillOpacity="0.85" />
          ))}
        </W>
      );
    }
    case "meter": {
      const frac = Math.min(1, Math.max(0, spec.value / Math.max(1e-6, spec.max)));
      const a0 = 160;
      const a1 = a0 + frac * 220;
      const cx = 50, cy = 40, r = 30;
      const pt = (deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
      const [x1, y1] = pt(a0);
      const [x2, y2] = pt(a1);
      return (
        <W>
          <path d={`M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`} fill="none" stroke={SPECTRAL} strokeOpacity="0.9" strokeWidth="3" strokeLinecap="round" />
          <path d="M 20 40 A 30 30 0 1 1 80 40" fill="none" stroke={SPECTRAL} strokeOpacity="0.18" strokeWidth="1" />
        </W>
      );
    }
    case "palette": {
      const cols = spec.colors.slice(0, 6);
      return (
        <W>
          {cols.map((c, i) => {
            const w = 84 / cols.length;
            return <rect key={c.id} x={8 + i * w} y={12} width={w - 2.4} height="20" rx="3" fill={c.hex} fillOpacity="0.85" />;
          })}
        </W>
      );
    }
    case "canvas": {
      const sx = 100 / Math.max(1, spec.width);
      const sy = 44 / Math.max(1, spec.height);
      return (
        <W>
          {spec.elements.slice(0, 18).map((e) => {
            const fill = e.fill ?? SPECTRAL;
            if (e.type === "circle") return <circle key={e.id} cx={e.x * sx} cy={e.y * sy} r={(e.r ?? 12) * Math.max(sx, sy)} fill={fill} fillOpacity={e.opacity ?? 0.8} />;
            if (e.type === "rect") return <rect key={e.id} x={e.x * sx} y={e.y * sy} width={(e.w ?? 40) * sx} height={(e.h ?? 30) * sy} rx="2" fill={fill} fillOpacity={e.opacity ?? 0.8} />;
            if (e.type === "line") return <line key={e.id} x1={e.x * sx} y1={e.y * sy} x2={(e.x + (e.w ?? 60)) * sx} y2={(e.y + (e.h ?? 0)) * sy} stroke={fill} strokeOpacity={e.opacity ?? 0.8} strokeWidth="1" />;
            return null;
          })}
        </W>
      );
    }
    case "cards": {
      const n = Math.min(4, spec.items.length);
      return (
        <W>
          {Array.from({ length: n }, (_, i) => (
            <rect key={spec.items[i].id} x={6 + i * (88 / n)} y={8} width={88 / n - 3} height="28" rx="4" fill={spec.items[i].accent ?? SPECTRAL} fillOpacity={0.5 + ((seed >> (i * 3)) % 5) * 0.08} />
          ))}
        </W>
      );
    }
    case "tree": {
      const rows: { x: number; y: number }[] = [];
      let count = 0;
      const walk = (node: { children?: unknown[] }, depth: number) => {
        if (!node || count >= 9) return;
        rows.push({ x: 10 + depth * 22, y: 10 + (count % 5) * 7 });
        count += 1;
        if (Array.isArray(node.children)) for (const c of node.children.slice(0, 3)) walk(c as { children?: unknown[] }, depth + 1);
      };
      walk(spec.root as { children?: unknown[] }, 0);
      return (
        <W>
          {rows.map((p, i) =>
            i === 0 ? null : (
              <line key={`l${i}`} x1={rows[i - 1].x} y1={rows[i - 1].y} x2={p.x} y2={p.y} stroke={SPECTRAL} strokeOpacity="0.3" strokeWidth="0.7" />
            )
          )}
          {rows.map((p, i) => (
            <circle key={`n${i}`} cx={p.x} cy={p.y} r="2" fill={SPECTRAL} fillOpacity="0.85" />
          ))}
        </W>
      );
    }
    case "timeline": {
      const n = Math.min(5, spec.items.length);
      return (
        <W>
          <line x1="10" y1="22" x2="90" y2="22" stroke={SPECTRAL} strokeOpacity="0.3" strokeWidth="1" />
          {Array.from({ length: n }, (_, i) => (
            <circle key={spec.items[i].id} cx={14 + (i * 72) / Math.max(1, n - 1)} cy="22" r="3" fill={SPECTRAL} fillOpacity={0.55 + i * 0.08} />
          ))}
        </W>
      );
    }
    case "compare": {
      const n = Math.min(4, spec.columns.length);
      return (
        <W>
          {Array.from({ length: n }, (_, i) => {
            const rows = spec.columns[i].rows.length;
            const h = 6 + Math.min(26, rows * 5);
            return <rect key={spec.columns[i].id} x={10 + i * (80 / n)} y={36 - h} width={80 / n - 4} height={h} rx="2" fill={SPECTRAL} fillOpacity={0.35 + i * 0.12} />;
          })}
        </W>
      );
    }
    case "field": {
      const n = Math.min(3, spec.fields.length);
      return (
        <W>
          {Array.from({ length: n }, (_, i) => (
            <g key={spec.fields[i].id}>
              <rect x="10" y={8 + i * 11} width="80" height="8" rx="2.5" fill="none" stroke={SPECTRAL} strokeOpacity="0.4" strokeWidth="0.8" />
              <circle cx="16" cy={12 + i * 11} r="1.6" fill={SPECTRAL} fillOpacity="0.8" />
            </g>
          ))}
        </W>
      );
    }
    case "expandable": {
      const n = Math.min(3, spec.items.length);
      return (
        <W>
          {Array.from({ length: n }, (_, i) => (
            <g key={spec.items[i].id}>
              <line x1="10" y1={10 + i * 11} x2={70 + ((seed >> i) % 3) * 6} y2={10 + i * 11} stroke={SPECTRAL} strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
              <path d={`M ${78 + ((seed >> i) % 3) * 6} ${7 + i * 11} l 3.5 3 l -3.5 3`} fill="none" stroke={SPECTRAL} strokeOpacity="0.7" strokeWidth="1" />
            </g>
          ))}
        </W>
      );
    }
    case "actions": {
      const n = Math.min(3, spec.items.length);
      return (
        <W>
          {Array.from({ length: n }, (_, i) => {
            const w = 24 + ((seed >> (i * 2)) % 14);
            return <rect key={spec.items[i].id} x={10 + i * 27} y={14} width={w} height="14" rx="7" fill={SPECTRAL} fillOpacity={0.4 + i * 0.14} />;
          })}
        </W>
      );
    }
    default:
      return (
        <W>
          <circle cx="50" cy="22" r="12" fill="none" stroke={SPECTRAL} strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="50" cy="22" r="4" fill={SPECTRAL} fillOpacity="0.7" />
        </W>
      );
  }
}

/** The miniature — memoized: a preview never redraws unless its spec or
    its shared breath changes. */
export const WorkspacePreview = memo(function WorkspacePreview({
  spec,
  sharedRatio,
}: {
  spec: VesselSpec;
  /** 0..1 the constellation's shared breath, tinting the miniature */
  sharedRatio?: number;
}) {
  const breathe =
    typeof sharedRatio === "number" && sharedRatio >= 0
      ? { filter: `saturate(${(0.9 + sharedRatio * 0.5).toFixed(2)})`, opacity: String(0.72 + sharedRatio * 0.28) }
      : undefined;
  return (
    <div className="const-preview-wrap" style={breathe}>
      <PreviewBody spec={spec} />
    </div>
  );
});
