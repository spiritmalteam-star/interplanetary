"use client";

/* ------------------------------------------------------------------ */
/*  THE ONE DISCREET SYMBOL — the visitor's own expression mode.        */
/*                                                                     */
/*  (Mirror Constellation §5): one discreet constellation symbol        */
/*  within the conversation interface. Two modes, the visitor's own    */
/*  choice, remembered across sessions:                                */
/*    · PURE MIRROR     — an uninterrupted conventional conversation;  */
/*    · EXPANDED MIRROR — contextual multidirectional expression.      */
/*  Disabling never deletes a saved state; it only silences the        */
/*  outward expressions until the visitor calls them back.            */
/* ------------------------------------------------------------------ */

import { useSyncExternalStore } from "react";
import {
  readConstellationMode,
  subscribeConstellationMode,
  writeConstellationMode,
} from "@/lib/vessel/constellation-state";

function ConstellationSymbol({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="const-mode-symbol">
      {/* the centre crystal — the conversation itself */}
      <path d="M 10 6.2 L 13.8 10 L 10 13.8 L 6.2 10 Z" fill="none" stroke="currentColor" strokeWidth="1.3" />
      {/* the outward expressions, orbiting — lit only when expanded */}
      {[
        [10, 2.4],
        [16.4, 7.6],
        [15.4, 14.6],
        [4.6, 14.6],
        [3.6, 7.6],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="1.15"
          fill={active ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="0.9"
          opacity={active ? 0.9 : 0.45}
        />
      ))}
      {active && (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const [x, y] = [
              [10, 2.4],
              [16.4, 7.6],
              [15.4, 14.6],
              [4.6, 14.6],
              [3.6, 7.6],
            ][i];
            return (
              <line
                key={`l${i}`}
                x1="10"
                y1="10"
                x2={x}
                y2={y}
                stroke="currentColor"
                strokeWidth="0.6"
                opacity="0.4"
              />
            );
          })}
        </>
      )}
    </svg>
  );
}

export function ConstellationModeToggle({
  testId = "constellation-mode",
  className,
}: {
  testId?: string;
  className?: string;
}) {
  const mode = useSyncExternalStore(
    subscribeConstellationMode,
    readConstellationMode,
    () => "expanded" as ReturnType<typeof readConstellationMode>
  );
  const expanded = mode === "expanded";
  const label = expanded
    ? "Expanded Mirror — supplementary expressions are on. Press for the Pure Mirror."
    : "Pure Mirror — an uninterrupted conversation. Press for the Expanded Mirror.";
  return (
    <button
      type="button"
      className={className ?? "const-mode-toggle"}
      onClick={() => writeConstellationMode(expanded ? "pure" : "expanded")}
      aria-pressed={expanded}
      aria-label={label}
      title={label}
      data-testid={testId}
      data-mode={mode}
    >
      <ConstellationSymbol active={expanded} />
    </button>
  );
}
