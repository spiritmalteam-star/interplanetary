/* ------------------------------------------------------------------ */
/*  WHERE THE CABLES' CHIPS STAND — pure geometry, no DOM.             */
/*                                                                     */
/*  The Orb and its ring of focused Mirrors are one KEEP-OUT circle:   */
/*  no chip may enter it (with a clear margin), whether the ring is    */
/*  open or not, so opening the ring never hides a chip and a chip    */
/*  never covers an orb. Chips stand in columns:                       */
/*   - wide screens: column 0 hugs the circle's curve on the side      */
/*     away from the chat, further columns stand straight beyond it,  */
/*     and what is left may stand between the circle and the chat;    */
/*   - tablets and phones: two columns, one each side of the centre   */
/*     line, hugging the circle — beside the ring where there is      */
/*     room, above and below it where there is not.                    */
/*  Each column fills from the Orb's height outward (centre-out), a    */
/*  chip that fits nowhere is left out, never squeezed or overlapped. */
/* ------------------------------------------------------------------ */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LayoutInput {
  mode: "side" | "stack";
  /** the stage's size */
  width: number;
  height: number;
  /** the Orb's centre and the keep-out radius (the ring's own radius, or the sphere's, whichever is larger) */
  cx: number;
  cy: number;
  radius: number;
  /** clear space kept between the circle and any chip */
  gap: number;
  /** the highest a chip may stand (below the header) and the lowest */
  top: number;
  bottom: number;
  /** side mode: where the chat begins (chips never reach it) */
  chatLeft?: number;
  /** other things no chip may cover (the scope pill, the state light…) */
  obstacles?: Rect[];
  /** the widest a chip is drawn (its column's width) */
  colW: number;
  /** vertical space between chips in a column, and between columns */
  vGap?: number;
  hGap?: number;
  /** the smallest margin from the stage's edges */
  edge?: number;
}

export interface Placed {
  id: string;
  left: number;
  top: number;
  /** the point on the chip the cable ends at */
  ax: number;
  ay: number;
  /** "h" cables bend sideways, "v" cables rise or fall */
  bend: "h" | "v";
}

const overlaps = (a: Rect, b: Rect) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

/** the nearest vertical distance from y-span [top, bottom] to cy (0 when the span crosses it) */
function nearestDy(top: number, bottom: number, cy: number): number {
  if (top <= cy && bottom >= cy) return 0;
  return Math.min(Math.abs(top - cy), Math.abs(bottom - cy));
}

/** how far from the centre line a chip spanning [top, bottom] must stay to keep out of the circle of radius r */
function halfChord(top: number, bottom: number, cy: number, r: number): number {
  const dy = nearestDy(top, bottom, cy);
  return dy >= r ? 0 : Math.sqrt(r * r - dy * dy);
}

interface Column {
  /** which way the chip grows from its anchor */
  side: "left" | "right";
  /** the anchor for a chip spanning [top, bottom]: its right edge (side left) or left edge (side right); null = no room */
  anchor(top: number, bottom: number, w: number): number | null;
  bend: "h" | "v";
}

export function layoutChips(chips: { id: string; w: number; h: number }[], g: LayoutInput): Placed[] {
  const edge = g.edge ?? 10;
  const vGap = g.vGap ?? 10;
  const hGap = g.hGap ?? 26;
  const R = g.radius + g.gap;
  const columns: Column[] = [];

  if (g.mode === "side") {
    /* the side away from the chat: column 0 follows the curve (never past a third of the radius towards the centre line,
       so chips above and below the ring do not crowd the title), further columns stand straight */
    const straight0 = g.cx - R;
    columns.push({
      side: "left",
      bend: "h",
      anchor: (t, b) => Math.min(g.cx - g.radius * 0.45, g.cx - halfChord(t, b, g.cy, R)),
    });
    for (let k = 1; k < 6; k++) {
      const x = straight0 - k * (g.colW + hGap);
      if (x - 120 < edge) break; // no room for even a narrow chip
      columns.push({ side: "left", bend: "h", anchor: () => x });
    }
    /* between the circle and the chat, when there is room */
    const limit = (g.chatLeft ?? g.width) - 12;
    columns.push({
      side: "right",
      bend: "h",
      anchor: (t, b, w) => {
        const x = Math.max(g.cx + g.radius * 0.45, g.cx + halfChord(t, b, g.cy, R));
        return x + w <= limit ? x : null;
      },
    });
  } else {
    /* tablets and phones: one column each side of the centre line, hugging the circle */
    columns.push({ side: "left", bend: "v", anchor: (t, b) => Math.min(g.cx - 8, g.cx - halfChord(t, b, g.cy, R)) });
    columns.push({ side: "right", bend: "v", anchor: (t, b) => Math.max(g.cx + 8, g.cx + halfChord(t, b, g.cy, R)) });
  }

  const placed: Placed[] = [];
  const taken: Rect[] = [];
  const blocked = (r: Rect) =>
    r.left < edge ||
    r.left + r.width > g.width - edge ||
    r.top < g.top ||
    r.top + r.height > g.bottom ||
    taken.some((x) => overlaps(x, { left: r.left - 4, top: r.top - vGap / 2, width: r.width + 8, height: r.height + vGap })) ||
    (g.obstacles ?? []).some((o) => overlaps(o, r));

  /* try to stand a chip in one column, as close to the Orb's height as possible (centre-out) */
  const tryColumn = (col: Column, c: { id: string; w: number; h: number }): Placed | null => {
    const step = 6;
    const maxSteps = Math.ceil(Math.max(g.cy - g.top, g.bottom - g.cy) / step) + 2;
    for (let i = 0; i <= maxSteps; i++) {
      for (const dir of i === 0 ? [0] : [1, -1]) {
        const top = Math.round(g.cy - c.h / 2 + dir * i * step);
        const bottom = top + c.h;
        const a = col.anchor(top, bottom, c.w);
        if (a === null) continue;
        const left = Math.round(col.side === "left" ? a - c.w : a);
        const r = { left, top, width: c.w, height: c.h };
        if (blocked(r)) continue;
        /* the circle itself, checked exactly (the anchor keeps out; this guards rounding) */
        const nx = Math.max(left, Math.min(g.cx, left + c.w));
        const ny = Math.max(top, Math.min(g.cy, bottom));
        if (Math.hypot(nx - g.cx, ny - g.cy) < R - 1) continue;
        const ax = col.side === "left" ? left + c.w : left;
        return { id: c.id, left, top, ax, ay: top + c.h / 2, bend: col.bend };
      }
    }
    return null;
  };

  if (g.mode === "side") {
    /* nearest first: column 0 fills, then the next one out, then the space by the chat */
    for (const c of chips) {
      for (const col of columns) {
        const p = tryColumn(col, c);
        if (p) {
          placed.push(p);
          taken.push({ left: p.left, top: p.top, width: c.w, height: c.h });
          break;
        }
      }
    }
  } else {
    /* both sides alternately, so the two columns stay balanced */
    chips.forEach((c, i) => {
      const order = i % 2 === 0 ? [columns[0], columns[1]] : [columns[1], columns[0]];
      for (const col of order) {
        const p = tryColumn(col, c);
        if (p) {
          /* a vertical cable meets the chip at its edge nearest the Orb */
          const v = p.top + c.h / 2 < g.cy ? { ax: p.left + c.w / 2, ay: p.top + c.h + 1 } : { ax: p.left + c.w / 2, ay: p.top - 1 };
          const beside = Math.abs(p.top + c.h / 2 - g.cy) < R;
          placed.push(beside ? { ...p, bend: "h" } : { ...p, ...v });
          taken.push({ left: p.left, top: p.top, width: c.w, height: c.h });
          break;
        }
      }
    });
  }
  return placed;
}
