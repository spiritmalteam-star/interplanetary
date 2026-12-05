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
  /** how a petal set interlocks with the plate (petal sets only) */
  arrange?: Arrange;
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

/** Petal sets: large near-square jewels (the actions of reading and studio workplaces). They are not buttons beside a panel:
    they interlock with the working plate, edge to edge, the way the Mirror's own mosaic does. Each workplace arranges them its own way:
    "flank" (a sanctuary: the plate between two stacks), "spine" (a library: a column of spines beside a wide reader),
    "band" (a studio: a stage above, a row of pieces locked beneath it). */
export type Arrange = "flank" | "spine" | "band" | "orbit" | "lab" | "gallery" | "compass";

export function isPetalSet(aspects: number[]): boolean {
  const t = aspects.slice(1);
  return t.length > 0 && t.filter((v) => v < 1.4).length * 2 >= t.length;
}

const TUCK = 0.22; // how far a jewel slides under the plate's rim so the edges meet
const OV = 0.06; // vertical overlap between stacked jewels

function composePetals({ W, H, aspects, mode, primary, arrange = "flank" }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const hide = (i: number) => (out[i] = { x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 });
  if (mode === "focus") {
    out[primary] = { x: 4, y: 4, w: W - 8, h: H - 8, z: 6, rot: 0, show: 1 };
    for (let i = 0; i <= n; i++) if (i !== primary) hide(i);
    return out;
  }
  const items = [0, ...Array.from({ length: n }, (_, i) => i + 1)].filter((i) => i !== primary);
  const minA = Math.min(...items.map((i) => aspects[i]));
  const AH = H - 8;
  const wide = !isTall(W, H);

  /* jewels beneath the plate, interlocked with its lower rim and with each other. A wide piece takes
     the room of one and a half; when a row would make the jewels too small to read and tap, the set
     wraps to a second (or third) row. */
  const row = (maxShare: number) => {
    const wgt = (i: number) => (aspects[i] > 1.8 ? 1.7 : 1);
    const total = items.reduce((t, i) => t + wgt(i), 0);
    const pack = (R: number) => {
      const rows: number[][] = [[]];
      let used = 0;
      for (const i of items) {
        const cur = rows[rows.length - 1];
        if (cur.length && used + wgt(i) / 2 > total / R && rows.length < R) {
          rows.push([]);
          used = 0;
        }
        rows[rows.length - 1].push(i);
        used += wgt(i);
      }
      return rows;
    };
    const unitsOf = (r: number[]) => r.reduce((t, i) => t + wgt(i), 0);
    let rows = pack(1);
    let sw = 0;
    for (let R = 1; R <= 3; R++) {
      rows = pack(R);
      const factor = Math.max(...rows.map((r) => 0.86 * (unitsOf(r) - wgt(r[r.length - 1])) + wgt(r[r.length - 1])));
      sw = (W - 8) / factor;
      if (sw >= 76 || R === 3 || rows.length < R) break;
    }
    const R = rows.length;
    sw = Math.min(sw, ((maxShare * AH) / R) * minA, 460);
    const sh = sw / minA;
    const plateH = Math.max(240, AH - R * sh * 0.9);
    out[primary] = { x: 4, y: 4, w: W - 8, h: plateH, z: 6, rot: 0, show: 1 };
    rows.forEach((members, r) => {
      const widths = members.map((i) => sw * wgt(i));
      const pitchOf = (k: number) => widths[k] * 0.86;
      const rowW = widths.reduce((t, w, k) => t + (k < widths.length - 1 ? pitchOf(k) : w), 0);
      let x = (W - rowW) / 2;
      members.forEach((item, k) => {
        const w = widths[k];
        const h = w / aspects[item];
        out[item] = { x, y: 4 + plateH - sh * 0.1 + r * sh * 0.9 + (sh - h) / 2, w, h, z: 2 + (k % 2), rot: 0, show: 1 };
        x += pitchOf(k);
      });
    });
  };

  if (!wide) {
    row(0.3);
    return out;
  }
  if (arrange === "band") {
    row(0.34);
    return out;
  }
  if (arrange === "spine") {
    // a column of spines at the left; the reader takes everything else
    const m = items.length;
    const sw = Math.min(W * 0.26, (AH / (m * (1 - OV) + OV)) * minA, 420);
    const x0 = 4 + sw * (1 - TUCK);
    out[primary] = { x: x0, y: 4, w: W - 4 - x0, h: AH, z: 6, rot: 0, show: 1 };
    const total = items.reduce((t, i) => t + (sw / aspects[i]) * (1 - OV), 0) + (sw / minA) * OV;
    let y = 4 + Math.max(0, (AH - total) / 2);
    items.forEach((item) => {
      const h = sw / aspects[item];
      out[item] = { x: 4, y, w: sw, h, z: 2, rot: 0, show: 1 };
      y += h * (1 - OV);
    });
    return out;
  }
  // flank: the plate between two stacks whose edges slide under its rim
  const m = items.length;
  const L = Math.ceil(m / 2);
  const stackMax = Math.max(L, m - L);
  let sw = Math.min(W * 0.3, (AH / (stackMax * (1 - OV) + OV)) * minA, 480);
  const minPlate = W * 0.5;
  if (W - 2 * sw * (1 - TUCK) < minPlate) sw = (W - minPlate) / (2 * (1 - TUCK));
  const pw = W - 2 * sw * (1 - TUCK);
  const px = (W - pw) / 2;
  out[primary] = { x: px, y: 4, w: pw, h: AH, z: 6, rot: 0, show: 1 };
  [items.slice(0, L), items.slice(L)].forEach((col, side) => {
    const total = col.reduce((t, i) => t + (sw / aspects[i]) * (1 - OV), 0) + (sw / minA) * OV;
    let y = 4 + Math.max(0, (AH - total) / 2);
    col.forEach((item) => {
      const h = sw / aspects[item];
      out[item] = { x: side === 0 ? px - sw * (1 - TUCK) : px + pw - sw * TUCK, y, w: sw, h, z: 2, rot: 0, show: 1 };
      y += h * (1 - OV);
    });
  });
  return out;
}


/** ORBIT — the observatory's own geometry. The working plate stands at the centre like a lens; the pieces are not two
    tidy stacks but bodies on either side of it: each one a different size, drawn alternately outward and inward,
    spread down the whole height so the atmosphere shows between them, their inner edges sliding under the plate's rim.
    Wide windows only (phones reassemble vertically, as every workplace does). */
function composeOrbit({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const items = [0, ...Array.from({ length: n }, (_, i) => i + 1)].filter((i) => i !== primary);
  const m = items.length;
  const AH = H - 8;
  const L = Math.ceil(m / 2);
  const cols: number[][] = [items.slice(0, L), items.slice(L)];
  const settled = mode === "settled";
  const SIZE = [1, 0.86, 0.95, 0.9];
  const TUCK_O = 0.3;
  const widest = Math.max(...items.map((i) => aspects[i]));
  // the satellite width: the plate keeps at least half the window; the tallest stack fits its column
  let sw = Math.min(W * (settled ? 0.2 : 0.27), 480);
  const stackNeed = (col: number[]) => col.reduce((t, i, k) => t + (sw * SIZE[k % SIZE.length]) / aspects[i], 0);
  while (sw > 90 && Math.max(...cols.map(stackNeed)) > AH * 0.9) sw *= 0.94;
  if (W - 2 * sw * (1 - TUCK_O) < W * 0.5) sw = (W - W * 0.5) / (2 * (1 - TUCK_O));
  void widest;
  const pw = W - 2 * sw * (1 - TUCK_O);
  const px = (W - pw) / 2;
  out[primary] = { x: px, y: 4, w: pw, h: AH, z: 6, rot: 0, show: 1 };
  cols.forEach((col, side) => {
    const hs = col.map((i, k) => (sw * SIZE[k % SIZE.length]) / aspects[i]);
    const free = Math.max(0, AH - hs.reduce((a, b) => a + b, 0));
    const gap = col.length > 1 ? free / (col.length - 1) : 0;
    let y = 4 + (col.length > 1 ? 0 : free / 2);
    col.forEach((item, k) => {
      const w = sw * SIZE[k % SIZE.length];
      const h = hs[k];
      // alternately outward (further from the plate) and inward (deeper under its rim)
      const swing = (k % 2 === 0 ? -0.04 : 0.1) * sw;
      const x = side === 0 ? px - w * (1 - TUCK_O) - swing + (sw - w) * 0 : px + pw - w * TUCK_O + swing;
      out[item] = { x: Math.max(2, Math.min(W - w - 2, x)), y, w, h, z: 2 + (k % 2), rot: side === 0 ? (k % 2 ? 1.1 : -0.9) : k % 2 ? -1.1 : 0.9, show: 1 };
      y += h + gap;
    });
  });
  return out;
}


/** LAB — the invention workshop's own geometry. The working plate is a wide drafting table on the right; the stations stand on
    the left as a coil: one column of instruments whose centres follow a sine curve (bulging in toward the table in the middle,
    drawn back out at the ends), each a little tilted like a thing set down on a bench. Wide windows only. */
function composeLab({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const items = [0, ...Array.from({ length: n }, (_, i) => i + 1)].filter((i) => i !== primary);
  const m = items.length;
  const AH = H - 8;
  const settled = mode === "settled";
  const TUCK_L = 0.16;
  const BULGE = 0.2;
  let sw = Math.min(W * (settled ? 0.22 : 0.3), 460);
  const need = () => items.reduce((t, i) => t + sw / aspects[i], 0);
  while (sw > 90 && need() > AH * 0.96) sw *= 0.95;
  if (W - sw * (1 - TUCK_L) - sw * BULGE < W * 0.52) sw = (W * 0.48) / (1 - TUCK_L + BULGE);
  const pw = W - sw * (1 - TUCK_L) - sw * BULGE;
  const px = W - pw;
  out[primary] = { x: px, y: 4, w: pw, h: AH, z: 6, rot: 0, show: 1 };
  const hs = items.map((i) => sw / aspects[i]);
  const free = Math.max(0, AH - hs.reduce((a, b) => a + b, 0));
  const gap = m > 1 ? free / (m - 1) : 0;
  let y = 4 + (m > 1 ? 0 : free / 2);
  items.forEach((item, k) => {
    const t = m > 1 ? k / (m - 1) : 0.5;
    const bulge = Math.sin(Math.PI * t) * BULGE * sw;
    const x = 2 + bulge;
    out[item] = { x: Math.min(x, px - sw * (1 - TUCK_L)), y, w: sw, h: hs[k], z: 2 + (k % 2), rot: k % 2 ? 1.4 : -1.2, show: 1 };
    y += hs[k] + gap;
  });
  return out;
}

/* THE GALLERY — the atelier hangs its windows like framed studies along a picture rail across the
   top, sagging gently in the middle like a garland, each tilted a little further along the curve;
   the canvas stands beneath them, taking everything the rail leaves. */
function composeGallery({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const items = [0, ...Array.from({ length: n }, (_, i) => i + 1)].filter((i) => i !== primary);
  const m = items.length;
  const settled = mode === "settled";
  const SAG = 0.24;
  const TUCK_G = 0.2;
  let sw = Math.min(W / (m * 0.9), settled ? 230 : 340);
  const rail = () => {
    const hs = items.map((i) => sw / aspects[i]);
    return Math.max(...hs) * (1 + SAG) + 6;
  };
  while (sw > 90 && rail() > H * 0.3) sw *= 0.95;
  const step = m > 1 ? (W - sw - 4) / (m - 1) : 0;
  let bottom = 0;
  items.forEach((item, k) => {
    const t = m > 1 ? k / (m - 1) : 0.5;
    const h = sw / aspects[item];
    const y = 4 + Math.sin(Math.PI * t) * SAG * (sw / Math.min(...items.map((i) => aspects[i])));
    out[item] = { x: 2 + (m > 1 ? k * step : (W - sw) / 2), y, w: sw, h, z: 2 + (k % 2), rot: (t - 0.5) * 6 + (k % 2 ? 0.8 : -0.8), show: 1 };
    bottom = Math.max(bottom, y + h);
  });
  const top = Math.max(0, bottom - Math.max(...items.map((i) => sw / aspects[i])) * TUCK_G);
  out[primary] = { x: 4, y: top, w: W - 8, h: H - top - 4, z: 6, rot: 0, show: 1 };
  return out;
}

export function compose({ W, H, aspects, mode, primary, arrange }: ComposeIn): Rect[] {
  if (arrange === "orbit" && mode !== "focus" && !isTall(W, H) && aspects.length > 1) return composeOrbit({ W, H, aspects, mode, primary });
  if (arrange === "lab" && mode !== "focus" && !isTall(W, H) && aspects.length > 1) return composeLab({ W, H, aspects, mode, primary });
  if (arrange === "gallery" && mode !== "focus" && !isTall(W, H) && aspects.length > 1) return composeGallery({ W, H, aspects, mode, primary });
  if (arrange === "compass" && mode !== "focus" && !isTall(W, H) && aspects.length > 1 && aspects.length <= 5) return composeCompass({ W, H, aspects, mode, primary });
  if (isPetalSet(aspects)) return composePetals({ W, H, aspects, mode, primary, arrange });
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

/* THE COMPASS — a navigator's rose around the working plate: the stations stand at north, east, south and west like
   the points of an instrument, the east and west ones turned upright so they read as the rose's own arms. The plate
   keeps the centre and gives up only what each arm needs; the cycle reads clockwise from the north. */
function composeCompass({ W, H, aspects, mode, primary }: ComposeIn): Rect[] {
  const n = aspects.length - 1;
  const out: Rect[] = aspects.map(() => ({ x: W / 2, y: H / 2, w: 0, h: 0, z: 1, rot: 0, show: 0 }));
  const items = [0, ...Array.from({ length: n }, (_, i) => i + 1)].filter((i) => i !== primary);
  const m = items.length;
  const AH = H - 8;
  const TUCK = 0.34;
  const settled = mode === "settled";
  // clockwise from the north: 1 → N, 2 → N+S, 3 → N+E+S, 4 → N+E+S+W
  const points = m === 1 ? ["N"] : m === 2 ? ["N", "S"] : m === 3 ? ["N", "E", "S"] : ["N", "E", "S", "W"];
  const place = items.map((item, k) => ({ item, at: points[k] }));
  const vertical = place.some((p) => p.at === "E" || p.at === "W");
  let sw = Math.min(W * (settled ? 0.26 : 0.32), 400, AH * (vertical ? 0.5 : 0.7));
  const hOf = (item: number) => sw / aspects[item];
  const arm = (at: string) => {
    const p = place.find((q) => q.at === at);
    return p ? hOf(p.item) * (1 - TUCK) : 0;
  };
  // the plate must keep at least 60% of the window each way
  for (let g = 0; g < 40 && (W - arm("E") - arm("W") < W * 0.6 || AH - arm("N") - arm("S") < AH * 0.6); g++) sw *= 0.93;
  const insetN = arm("N"), insetS = arm("S"), insetE = arm("E"), insetW = arm("W");
  const px = 2 + insetW;
  const py = 4 + insetN;
  const pw = W - 4 - insetW - insetE;
  const ph = AH - insetN - insetS;
  out[primary] = { x: px, y: py, w: pw, h: ph, z: 6, rot: 0, show: 1 };
  const cx = px + pw / 2;
  const cy = py + ph / 2;
  place.forEach(({ item, at }, k) => {
    const h = hOf(item);
    const z = 2 + (k % 2);
    const wobble = k % 2 ? 0.9 : -0.8;
    if (at === "N") out[item] = { x: cx - sw / 2, y: 4, w: sw, h, z, rot: wobble, show: 1 };
    else if (at === "S") out[item] = { x: cx - sw / 2, y: 4 + AH - h, w: sw, h, z, rot: -wobble, show: 1 };
    else if (at === "E") out[item] = { x: W - 2 - h / 2 - sw / 2, y: cy - h / 2, w: sw, h, z, rot: 90 + wobble, show: 1 };
    else out[item] = { x: 2 + h / 2 - sw / 2, y: cy - h / 2, w: sw, h, z, rot: -90 + wobble, show: 1 };
  });
  return out;
}
