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
    const sw = mode === "settled" ? W * 0.32 : W * 0.56;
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

/** Petal sets: compact, near-square jewels (the action pieces of reading and studio workplaces).
    They never take reading room: below the plate in one row on a phone, beside it on a wide screen. */
export function isPetalSet(aspects: number[]): boolean {
  const t = aspects.slice(1);
  return t.length > 0 && t.filter((v) => v < 1.4).length * 2 >= t.length;
}

function composePetals({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const hide = (i: number) => (out[i] = { x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 });
  if (mode === "focus") {
    out[primary] = { x: 4, y: 4, w: W - 8, h: H - 8, z: 6, rot: 0, show: 1 };
    for (let i = 0; i <= n; i++) if (i !== primary) hide(i);
    return out;
  }
  const tools = Array.from({ length: n }, (_, i) => i + 1);
  const gap = 8;
  if (isTall(W, H)) {
    // plate first; the petals in one row (two when many) beneath it; the plate keeps everything else
    const cols = n <= 5 ? Math.max(1, n) : Math.ceil(n / 2);
    const rows = Math.ceil(n / cols);
    const step = (W - 8 - gap * (cols - 1)) / cols; // the jewels' silhouettes are irregular: neighbours may share a corner of air
    const sw = Math.min(step * 1.16, 300);
    const sh = sw / Math.min(...aspects.slice(1)); // a row is as tall as its tallest jewel, so rows never touch
    const block = rows * sh + (rows - 1) * gap + 8;
    const plateH = Math.max(240, H - block - 12);
    out[primary] = { x: 4, y: 4, w: W - 8, h: plateH, z: 6, rot: 0, show: 1 };
    const pitch = Math.min(sw + gap, (W - 8 - sw) / Math.max(1, cols - 1));
    const rowW = sw + (cols - 1) * pitch;
    let k = 0;
    for (const item of [0, ...tools]) {
      if (item === primary) continue;
      const col = k % cols, row = Math.floor(k / cols);
      const a = aspects[item];
      const h = sw / a;
      out[item] = { x: (W - rowW) / 2 + col * pitch, y: plateH + 10 + row * (sh + gap) + (sh - h) / 2, w: sw, h, z: 2, rot: 0, show: 1 };
      k++;
    }
    return out;
  }
  // wide: the plate leads; the petals stand in the margins either side, a hair of rim between them
  const settled = mode === "settled";
  const pw = settled ? W * 0.76 : W * 0.58;
  const ph = H - 8;
  const others0 = aspects.length - 1 - (primary === 0 ? 0 : 0);
  const Lmax = Math.max(1, Math.ceil(others0 / 2));
  const minA = Math.min(...aspects.slice(1));
  const byHeight = ((H - 16 - (Lmax - 1) * 12) / Lmax) * minA;
  const sw = Math.min(settled ? W * 0.12 : W * 0.21, settled ? 220 : 400, byHeight);
  const px = W / 2 - pw / 2;
  out[primary] = { x: px, y: 4, w: pw, h: ph, z: 6, rot: 0, show: 1 };
  const others = [0, ...tools].filter((i) => i !== primary);
  const L = Math.ceil(others.length / 2);
  others.forEach((item, idx) => {
    const left = idx < L;
    const row = left ? idx : idx - L;
    const rows = left ? L : others.length - L;
    const sh = sw / aspects[item];
    const stack = rows * sh + (rows - 1) * 12;
    const top = H / 2 - stack / 2 + row * (sh + 12);
    const x = left ? Math.max(0, px - sw + sw * 0.04) : Math.min(W - sw, px + pw - sw * 0.04);
    out[item] = { x, y: top, w: sw, h: sh, z: 2, rot: 0, show: 1 };
  });
  return out;
}

export function compose({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  if (isPetalSet(aspects)) return composePetals({ W, H, aspects, mode, primary });
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const plate = plateSize(W, H, mode, n);
  const tall = isTall(W, H);
  if (tall && mode !== "focus" && n > 0) {
    // the plate takes exactly what the standing fragments below leave
    const settledT = mode === "settled";
    const cols0 = settledT ? 3 : 2;
    const sw0 = settledT ? W * 0.32 : W * 0.56;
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
  const sw = settled ? W * 0.32 : W * 0.56;
  const areaTop = py + plate.h / 2 - 8;
  const avgA = aspects.slice(1).reduce((t, v) => t + v, 0) / Math.max(1, n);
  const rowStep = (sw / avgA) * (settled ? 1.08 : 0.98);
  const colX = settled ? [W * 0.2, W * 0.5, W * 0.8] : [W * 0.28 + W * 0.02, W * 0.72 - W * 0.02];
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
