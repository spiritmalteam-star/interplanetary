"use client";

/* ------------------------------------------------------------------ */
/*  THE CONNECTING PATHWAYS — thin, luminous, meaningful lines.         */
/*                                                                     */
/*  (Mirror Constellation §1, §3): elegant connecting lines that       */
/*  emerge from relevant portions of the response and travel to the    */
/*  independent workspaces. Each path carries a real relationship:     */
/*  from the passage the expression illuminates to the expression      */
/*  itself. Crystalline endpoints, spectral room colour, a quiet       */
/*  energy flow along the line — nothing neon, nothing decorative:    */
/*  a line exists only where a relationship exists.                    */
/* ------------------------------------------------------------------ */

import { memo, useMemo } from "react";

export interface ConstellationLink {
  /** the workspace the line lands on */
  id: string;
  /** the passage point, in layer coordinates (px) */
  ax: number;
  ay: number;
  /** the workspace point, in layer coordinates (px) */
  bx: number;
  by: number;
  /** which side the line travels to (the curve leans that way) */
  side: "left" | "right";
  /** true while the workspace is opened — the line breathes louder */
  active?: boolean;
}

function curveFor(l: ConstellationLink): string {
  /* a soft horizontal-lean cubic — the line leaves its passage like a
     thought leaving the sentence, and settles into the workspace */
  const lean = l.side === "right" ? 0.45 : -0.45;
  const c1x = l.ax + (l.bx - l.ax) * 0.35 + lean * 30;
  const c1y = l.ay + (l.by - l.ay) * 0.12;
  const c2x = l.ax + (l.bx - l.ax) * 0.65 + lean * 12;
  const c2y = l.ay + (l.by - l.ay) * 0.88;
  return `M ${l.ax.toFixed(1)} ${l.ay.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${l.bx.toFixed(1)} ${l.by.toFixed(1)}`;
}

function ConnectionLayerImpl({
  links,
  width,
  height,
}: {
  links: ConstellationLink[];
  width: number;
  height: number;
}) {
  const curves = useMemo(() => links.map((l) => ({ ...l, d: curveFor(l) })), [links]);
  if (!links.length || width <= 0 || height <= 0) return null;
  return (
    <svg
      className="const-lines"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <defs>
        {curves.map((c) => (
          <linearGradient
            key={`g-${c.id}`}
            id={`const-grad-${c.id}`}
            gradientUnits="userSpaceOnUse"
            x1={c.ax}
            y1={c.ay}
            x2={c.bx}
            y2={c.by}
          >
            <stop offset="0" stopColor="var(--scope-a, var(--gd, #d8b571))" stopOpacity="0.06" />
            <stop offset="0.55" stopColor="var(--scope-a, var(--gd, #d8b571))" stopOpacity={c.active ? "0.6" : "0.34"} />
            <stop offset="1" stopColor="var(--scope-a, var(--gd, #d8b571))" stopOpacity={c.active ? "0.85" : "0.55"} />
          </linearGradient>
        ))}
      </defs>
      {curves.map((c) => (
        <g key={c.id}>
          {/* the pathway itself */}
          <path
            d={c.d}
            fill="none"
            stroke={`url(#const-grad-${c.id})`}
            strokeWidth={c.active ? 1.6 : 1.1}
            strokeLinecap="round"
          />
          {/* the quiet energy travelling the pathway */}
          <path d={c.d} fill="none" stroke="var(--scope-a, var(--gd, #d8b571))" strokeWidth="2.2" strokeLinecap="round" strokeOpacity={c.active ? 0.5 : 0.28} strokeDasharray="2 14" className="const-flow" style={{ animationDelay: `${(c.ax % 700) / 700}s` }} />
          {/* the crystalline node at the passage */}
          <circle cx={c.ax} cy={c.ay} r="2.6" className="const-node-anchor" />
          <circle cx={c.ax} cy={c.ay} r="6" className="const-node-halo" />
          {/* the diamond tip where the line meets the workspace */}
          <path
            d={`M ${c.bx} ${c.by - 4.4} L ${c.bx + 3.6} ${c.by} L ${c.bx} ${c.by + 4.4} L ${c.bx - 3.6} ${c.by} Z`}
            className={c.active ? "const-node-tip const-node-tip-active" : "const-node-tip"}
          />
        </g>
      ))}
    </svg>
  );
}

export const ConnectionLayer = memo(ConnectionLayerImpl);
