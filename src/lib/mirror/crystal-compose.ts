/* THE CRYSTAL'S ASSEMBLY — where every piece of a workplace stands.

   One workplace is ONE crystalline structure: a large central plate (the
   working plate — it holds the live room or the open tool) with the
   complementary fragments assembled against its edges. Choosing a
   fragment makes it the plate and sends the old plate to its place.
   Pure geometry: pixels in, pixels out. No React, no I/O (unit-tested).

   Items are indexed 0 = the room (the conversation), 1..n = tools. */

export type Mode = "assembled" | "settled" | "focus";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  /** small tilt in degrees so the edges lock like cut glass */
  rot: number;
  /** 1 = standing, 0 = tucked away (focus mode) */
  show: number;
}

export interface ComposeIn {
  W: number;
  H: number;
  /** native width/height of each item's art, index 0 = the room's plate */
  aspects: number[];
  mode: Mode;
  /** which item is the working plate (0 = the room) */
  primary: number;
}

export interface Plate {
  w: number;
  h: number;
}

export const isTall = (W: number, H: number) => W < 700 || H > W * 1.05;

/** the working plate's size for this window and mode */
export function plateSize(W: number, H: number, mode: Mode, n = 6): Plate {
  if (mode === "focus" || n === 0) return { w: W - 8, h: H - 8 };
  if (isTall(W, H)) {
    // the plate takes what the assembled fragments below it leave
    const cols = mode === "settled" ? 3 : 2;
    const sw = mode === "settled" ? W * 0.38 : W * 0.56;
    const rows = Math.ceil(n / cols);
    const block = rows * (sw / 2.6) * (mode === "settled" ? 1.08 : 0.98) + 6;
    return { w: W - 8, h: Math.max(260, H - block - 8) };
  }
  if (mode === "settled") return { w: W * 0.74, h: H * 0.98 };
  return { w: W * 0.56, h: H * 0.97 };
}

/** the slot order: item numbers (1..n) in the order the satellites stand */
function satelliteSlots(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i + 1);
}

export function compose({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const plate = plateSize(W, H, mode, n);
  const tall = isTall(W, H);
  if (tall && mode !== "focus" && n > 0) {
    // the plate takes exactly what the standing fragments below leave
    const settledT = mode === "settled";
    const cols0 = settledT ? 3 : 2;
    const sw0 = settledT ? W * 0.38 : W * 0.56;
    const rows0 = Math.ceil(n / cols0);
    const avg0 = aspects.slice(1).reduce((t, v) => t + v, 0) / n;
    const step0 = (sw0 / avg0) * (settledT ? 1.08 : 0.98);
    const tallest = sw0 / Math.min(...aspects);
    const block = (rows0 - 1) * step0 + tallest + 12;
    plate.h = Math.max(240, H - block - 8);
  }
  const slots = satelliteSlots(n);

  // where each item stands: the room and the chosen tool trade places
  const slotOf = (item: number): number => {
    if (primary === 0) return item - 1; // tool i -> slot i-1
    if (item === primary) return -1; // the plate
    if (item === 0) return primary - 1; // the room takes the chosen tool's slot
    return item - 1;
  };
  const artAspect = (item: number) => aspects[item];

  // ---- the plate -------------------------------------------------------
  const px = W / 2;
  const py = tall ? (mode === "focus" ? H / 2 : 4 + plate.h / 2) : H / 2;
  out[primary] = { x: px - plate.w / 2, y: py - plate.h / 2, w: plate.w, h: plate.h, z: 6, rot: 0, show: 1 };
  if (mode === "focus" || n === 0) {
    for (let i = 0; i <= n; i++) if (i !== primary) out[i] = { x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 };
    return out;
  }

  // ---- the satellites --------------------------------------------------
  if (!tall) {
    const settled = mode === "settled";
    const L = Math.ceil(n / 2);
    const R = n - L;
    const sw = settled ? Math.min(W * 0.13, 240) : Math.min(W * 0.24, 520);
    const plateL = px - plate.w / 2;
    const plateR = px + plate.w / 2;
    for (const item of [0, ...slots]) {
      if (item === primary) continue;
      const s = slotOf(item);
      const left = s < L;
      const row = left ? s : s - L;
      const rows = left ? L : R;
      const a = artAspect(item);
      const sh = sw / a;
      const mid = (rows - 1) / 2;
      const span = settled ? H * 0.62 : plate.h;
      const step = rows > 1 ? Math.min(sh * 1.06, span / (rows - 1)) : 0;
      const cy = H / 2 + (row - mid) * step;
      // the middle row stands further out (the plate's tip stands between)
      const outer = rows > 2 && row === Math.round(mid) ? (settled ? 0 : sw * 0.1) : 0;
      const tuck = settled ? sw * 0.02 : sw * 0.2;
      const lx = left ? plateL + tuck - sw - outer : plateR - tuck + outer;
      out[item] = { x: lx, y: cy - sh / 2, w: sw, h: sh, z: 2 + (row === Math.round(mid) ? 1 : 0), rot: left ? (row - mid) * -1.2 : (row - mid) * 1.2, show: 1 };
    }
    return out;
  }

  // portrait: the plate on top, the fragments assembled beneath it
  const settled = mode === "settled";
  const cols = settled ? 3 : 2;
  const sw = settled ? W * 0.38 : W * 0.56;
  const areaTop = py + plate.h / 2 - 8;
  const avgA = aspects.slice(1).reduce((t, v) => t + v, 0) / Math.max(1, n);
  const rowStep = (sw / avgA) * (settled ? 1.08 : 0.98);
  const colX = settled ? [W * 0.19, W * 0.5, W * 0.81] : [W * 0.28 + W * 0.02, W * 0.72 - W * 0.02];
  for (const item of [0, ...slots]) {
    if (item === primary) continue;
    const s2 = slotOf(item);
    const col = s2 % cols;
    const row = Math.floor(s2 / cols);
    const a = artAspect(item);
    const sh = sw / a;
    const cyy = areaTop + sh / 2 + row * rowStep;
    out[item] = { x: colX[col] - sw / 2, y: cyy - sh / 2, w: sw, h: sh, z: 2 + col, rot: (col - (cols - 1) / 2) * 1.6, show: 1 };
  }
  return out;
}
