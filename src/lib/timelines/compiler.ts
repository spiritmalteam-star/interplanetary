/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — THE COMPILER (a grammar of known generators).      */
/*                                                                     */
/*  manifest → for each object (and each repeat): its generator builds */
/*  real geometry in metres, samples its surfaces area-proportionally  */
/*  into oriented, anisotropic Gaussian surfels (centre, rotation,     */
/*  scales, opacity, colour), and declares what can be walked on and   */
/*  what blocks the way. Deterministic: the same manifest, seed and    */
/*  compiler version raise the same world. Pure code — runs and is     */
/*  tested without a GPU.                                              */
/*                                                                     */
/*  Visual language (the founder's kit): memory-matter — pearl, silver */
/*  and old gold surfels over a deep dark void; medium opacity on      */
/*  surfaces, brighter denser edges, dark creases kept, world-space    */
/*  noise (never re-randomised per frame).                             */
/* ------------------------------------------------------------------ */

import type { Body, Form, Kind, Manifest, Material, Opening, Part, Pattern, SceneObject, Sky, Track, Vec } from "./manifest.ts";
import { fbm3, noise3, rng, type Rng } from "./rng.ts";
import { terrainForm, terrainLoad, terrainLocalHeight, type TerrainVariant } from "./landscape.ts";

export const COMPILER_VERSION = "lm-0.2.0";

export interface Sink {
  push(x: number, y: number, z: number, sx: number, sy: number, sz: number, qx: number, qy: number, qz: number, qw: number, a: number, r: number, g: number, b: number): void;
}

export interface CompiledLayer {
  id: string;
  kind: Kind;
  build: (sink: Sink) => void;
  tracks: Track[];
  /** a figure walks: its splats are built in its own frame (feet at 0, facing +z) */
  figure?: { height: number };
  /** where its first copy stands (figures: where they start) */
  origin: Vec;
}

export interface Walkable {
  /** world-space centre and half extents in the object's own frame, its yaw, and the height to stand on */
  cx: number; cz: number; hw: number; hd: number; yaw: number;
  top: (lx: number, lz: number) => number;
}
export type Collider = { kind: "circle"; x: number; z: number; r: number; y0: number; y1: number } | { kind: "box"; cx: number; cz: number; hw: number; hd: number; yaw: number; y0: number; y1: number };

export interface Compiled {
  layers: CompiledLayer[];
  atmosphere: (sink: Sink) => void;
  walkable: Walkable[];
  corridors: { a: Vec; b: Vec; r: number }[];
  colliders: Collider[];
  anchors: Record<string, Vec>;
  spawn: Vec;
  tour: Vec[];
  background: [number, number, number];
  duration: number;
  /** a rough count, for the loading bar and the budget */
  estimate: number;
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const DEG = Math.PI / 180;

/* ---------------- materials ---------------- */

interface Mat { base: RGB; alpha: number; grain: number; edgeGlow: RGB; emit?: number }

function materials(m: Manifest): Record<Material, Mat> {
  const p = m.style.palette.map(hex);
  const pearl = p[0];
  const gold = p[1] ?? [0.85, 0.73, 0.53];
  const cool = p[2] ?? [0.71, 0.76, 0.82];
  const deep = p[3] ?? [0.38, 0.35, 0.28];
  const greenish = deep[1] > deep[0] && deep[1] > deep[2];
  return {
    stone: { base: mix(pearl, deep, 0.28), alpha: 0.78, grain: 0.22, edgeGlow: gold },
    pearl: { base: pearl, alpha: 0.7, grain: 0.12, edgeGlow: mix(pearl, gold, 0.4) },
    silver: { base: cool, alpha: 0.68, grain: 0.12, edgeGlow: mix(cool, pearl, 0.6) },
    gold: { base: gold, alpha: 0.8, grain: 0.14, edgeGlow: mix(gold, pearl, 0.35) },
    fabric: { base: mix(pearl, gold, 0.18), alpha: 0.42, grain: 0.1, edgeGlow: pearl },
    water: { base: mix([0.09, 0.14, 0.2], cool, 0.25), alpha: 0.6, grain: 0.1, edgeGlow: cool },
    foliage: { base: greenish ? deep : [0.4, 0.5, 0.41], alpha: 0.8, grain: 0.3, edgeGlow: mix(gold, [0.6, 0.7, 0.5], 0.5) },
    wood: { base: mix(gold, [0.5, 0.4, 0.3], 0.45), alpha: 0.72, grain: 0.22, edgeGlow: gold },
    glass: { base: mix(cool, pearl, 0.4), alpha: 0.3, grain: 0.06, edgeGlow: pearl },
    crystal: { base: mix(cool, pearl, 0.55), alpha: 0.48, grain: 0.05, edgeGlow: mix(pearl, cool, 0.25), emit: 0.25 },
    light: { base: mix(gold, pearl, 0.55), alpha: 0.85, grain: 0.04, edgeGlow: pearl, emit: 0.9 },
    obsidian: { base: mix([0.07, 0.07, 0.09], deep, 0.25), alpha: 0.88, grain: 0.18, edgeGlow: mix(cool, gold, 0.3) },
  };
}

/* ---------------- the surfel emitter: object frame → world, with shading ---------------- */

interface Frame {
  px: number; py: number; pz: number;
  cos: number; sin: number;
  qy: number; qw: number; // the yaw as a quaternion
  /** a full rotation (the Mirror's tilted and rolled parts): row-major 3×3 and its quaternion; when set, cos/sin/qy/qw are unused */
  m?: number[];
  q?: [number, number, number, number];
}

/** yaw, pitch, roll (radians, applied yaw · pitch · roll) → row-major 3×3 and quaternion */
export function rotationOf(yaw: number, pitch: number, roll: number): { m: number[]; q: [number, number, number, number] } {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry(yaw) · Rx(pitch) · Rz(roll)
  const m = [
    cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp,
    cp * sr, cp * cr, -sp,
    -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp,
  ];
  const q = quatFromBasis(m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]);
  const l = Math.hypot(...q) || 1;
  return { m, q: [q[0] / l, q[1] / l, q[2] / l, q[3] / l] };
}

/** a · b for row-major 3×3 matrices */
export const mulM = (a: number[], b: number[]) => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];

/** rotation matrix columns (u, v, n) → quaternion [x, y, z, w] */
function quatFromBasis(ux: number, uy: number, uz: number, vx: number, vy: number, vz: number, nx: number, ny: number, nz: number): [number, number, number, number] {
  const m00 = ux, m01 = vx, m02 = nx, m10 = uy, m11 = vy, m12 = ny, m20 = uz, m21 = vz, m22 = nz;
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s];
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
  return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
}

type Light = { lx: number; ly: number; lz: number; ambient: number; translucency: number };

class Painter {
  private sink: Sink;
  private frame: Frame;
  private mat: Mat;
  private light: Light;
  readonly r: Rng;
  readonly sp: number;
  constructor(sink: Sink, frame: Frame, mat: Mat, light: Light, r: Rng, sp: number) {
    this.sink = sink;
    this.frame = frame;
    this.mat = mat;
    this.light = light;
    this.r = r;
    this.sp = sp;
  }

  /** the same painter, its frame raised by dy (a figure on a plinth) */
  lifted(dy: number): Painter {
    return new Painter(this.sink, { ...this.frame, py: this.frame.py + dy }, this.mat, this.light, this.r, this.sp);
  }

  /** the same painter with another material as its default */
  withMat(mat: Mat): Painter {
    return new Painter(this.sink, this.frame, mat, this.light, this.r, this.sp);
  }

  /** the same painter in another frame (and optionally another material and spacing) */
  inFrame(frame: Frame, mat?: Mat, sp?: number): Painter {
    return new Painter(this.sink, frame, mat ?? this.mat, this.light, this.r, sp ?? this.sp);
  }

  get frameOf(): Frame { return this.frame; }
  get matOf(): Mat { return this.mat; }

  /**
   * one surfel at local point p, on a surface spanned by unit tangents u and v (normal = u × v), sized su × sv;
   * tone scales the colour (creases < 1, highlights > 1), edge (0..1) brightens and densifies silhouettes
   */
  surfel(x: number, y: number, z: number, ux: number, uy: number, uz: number, vx: number, vy: number, vz: number, su: number, sv: number, tone = 1, edge = 0, alphaK = 1, mat?: Mat) {
    const M = mat ?? this.mat;
    // an orthonormal frame, whatever the caller handed in (Gram–Schmidt: v made perpendicular to u)
    { const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; }
    { const d = vx * ux + vy * uy + vz * uz; vx -= d * ux; vy -= d * uy; vz -= d * uz; const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl; }
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const f = this.frame;
    // world position and normal (yaw about y, or the part's full rotation)
    let wx: number, wy: number, wz: number, wnx: number, wny: number, wnz: number;
    if (f.m) {
      const R = f.m;
      wx = f.px + R[0] * x + R[1] * y + R[2] * z; wy = f.py + R[3] * x + R[4] * y + R[5] * z; wz = f.pz + R[6] * x + R[7] * y + R[8] * z;
      wnx = R[0] * nx + R[1] * ny + R[2] * nz; wny = R[3] * nx + R[4] * ny + R[5] * nz; wnz = R[6] * nx + R[7] * ny + R[8] * nz;
    } else {
      wx = f.px + x * f.cos + z * f.sin;
      wz = f.pz - x * f.sin + z * f.cos;
      wy = f.py + y;
      wnx = nx * f.cos + nz * f.sin; wny = ny; wnz = -nx * f.sin + nz * f.cos;
    }
    // light: a soft key from above-front, an ambient floor, creases kept dark; what carries its own light ignores it
    const L = this.light;
    const lam = Math.abs(wnx * L.lx + wny * L.ly + wnz * L.lz);
    const grain = 1 + (fbm3(wx * 1.7, wy * 1.7, wz * 1.7) - 0.5) * 2 * M.grain;
    const lit = L.ambient + (1 - L.ambient) * (0.35 + 0.65 * lam);
    const em = M.emit ?? 0;
    const k = (lit * (1 - em) + 1.25 * em) * tone * grain;
    const e = clamp01(edge);
    // the luminous memory edges: brighter, warmer and more opaque than the face they bound
    const cr = M.base[0] * k * (1 - e * 0.4) + M.edgeGlow[0] * e * 1.05;
    const cg = M.base[1] * k * (1 - e * 0.4) + M.edgeGlow[1] * e * 1.05;
    const cb = M.base[2] * k * (1 - e * 0.4) + M.edgeGlow[2] * e * 1.05;
    const a = clamp01(M.alpha * (1 - L.translucency * 0.85) * alphaK + e * 0.38);
    // orientation: local basis (u, v, n) then the object's yaw
    const [bx, by, bz, bw] = quatFromBasis(ux, uy, uz, vx, vy, vz, nx, ny, nz);
    let qx: number, qy: number, qz: number, qw: number;
    if (f.q) {
      const [ax, ay, az, aw] = f.q; // Hamilton product f.q · basis
      qx = aw * bx + ax * bw + ay * bz - az * by;
      qy = aw * by - ax * bz + ay * bw + az * bx;
      qz = aw * bz + ax * by - ay * bx + az * bw;
      qw = aw * bw - ax * bx - ay * by - az * bz;
    } else {
      qx = f.qw * bx + f.qy * bz;
      qy = f.qw * by + f.qy * bw;
      qz = f.qw * bz - f.qy * bx;
      qw = f.qw * bw - f.qy * by;
    }
    // multiscale: on broad faces now and then a wide, faint under-surfel (never on thin parts); at edges a finer one
    const big = su > 0.05 && sv > 0.05 && this.r() < 0.06;
    const s = big ? 2.2 : e > 0.5 ? 0.7 : 1;
    this.sink.push(wx, wy, wz, su * s, sv * s, Math.min(su, sv) * 0.12, qx, qy, qz, qw, big ? a * 0.3 : a, cr, cg, cb);
  }

  /**
   * samples the parallelogram o + a·U + b·V (a, b in 0..1), stratified with jitter, spacing ≈ sp;
   * fn decides each sample (null = a hole, e.g. a window) and returns tone and edge
   */
  quad(ox: number, oy: number, oz: number, Ux: number, Uy: number, Uz: number, Vx: number, Vy: number, Vz: number, fn?: (a: number, b: number, lu: number, lv: number) => { tone?: number; edge?: number; alpha?: number; mat?: Mat } | null, spK = 1) {
    const lu = Math.hypot(Ux, Uy, Uz), lv = Math.hypot(Vx, Vy, Vz);
    if (lu < 1e-4 || lv < 1e-4) return;
    const sp = this.sp * spK;
    const nu = Math.max(1, Math.round(lu / sp)), nv = Math.max(1, Math.round(lv / sp));
    const ux = Ux / lu, uy = Uy / lu, uz = Uz / lu, vx = Vx / lv, vy = Vy / lv, vz = Vz / lv;
    const su = (lu / nu) * 0.52, sv = (lv / nv) * 0.52;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = (i + this.r()) / nu, b = (j + this.r()) / nv;
        const res = fn ? fn(a, b, lu, lv) : {};
        if (res === null) continue;
        // edges of every face are drawn a little brighter (the luminous memory edges)
        const faceEdge = Math.max(0, 1 - Math.min(a * lu, (1 - a) * lu, b * lv, (1 - b) * lv) / 0.09);
        const edge = Math.max(res.edge ?? 0, faceEdge * 0.7);
        this.surfel(ox + a * Ux + b * Vx, oy + a * Uy + b * Vy, oz + a * Uz + b * Vz, ux, uy, uz, vx, vy, vz, su, sv, res.tone ?? 1, edge, res.alpha ?? 1, res.mat);
      }
    }
  }

  /** an axis-aligned box's visible faces (skip lists faces to leave out: "top", "bottom", "x+", …) */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, fn?: Parameters<Painter["quad"]>[9], skip: string[] = []) {
    const W = x1 - x0, H = y1 - y0, D = z1 - z0;
    if (!skip.includes("top")) this.quad(x0, y1, z1, W, 0, 0, 0, 0, -D, fn);
    if (!skip.includes("bottom")) this.quad(x0, y0, z0, W, 0, 0, 0, 0, D, fn);
    if (!skip.includes("z+")) this.quad(x0, y0, z1, W, 0, 0, 0, H, 0, fn);
    if (!skip.includes("z-")) this.quad(x1, y0, z0, -W, 0, 0, 0, H, 0, fn);
    if (!skip.includes("x+")) this.quad(x1, y0, z1, 0, 0, -D, 0, H, 0, fn);
    if (!skip.includes("x-")) this.quad(x0, y0, z0, 0, 0, D, 0, H, 0, fn);
  }

  /** a surface of revolution about the local y axis: profile(t) → [radius, height], t in 0..1, around a0..a1 */
  revolve(cx: number, cz: number, profile: (t: number) => [number, number], a0: number, a1: number, lengthHint: number, fn?: (t: number, ang: number) => { tone?: number; edge?: number; alpha?: number; mat?: Mat } | null, spK = 1) {
    const sp = this.sp * spK;
    const nt = Math.max(2, Math.round(lengthHint / sp));
    for (let i = 0; i < nt; i++) {
      const t = (i + this.r()) / nt;
      const [rad, y] = profile(t);
      const [rad2, y2] = profile(Math.min(1, t + 0.01));
      const circ = Math.abs(a1 - a0) * Math.max(rad, 0.02);
      const na = Math.max(3, Math.round(circ / sp));
      for (let j = 0; j < na; j++) {
        const ang = a0 + ((j + this.r()) / na) * (a1 - a0);
        const res = fn ? fn(t, ang) : {};
        if (res === null) continue;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        // tangent around (u) and along the profile (v)
        const ux = -sa, uz = ca;
        let vx = (rad2 - rad) * ca, vy = y2 - y, vz = (rad2 - rad) * sa;
        const vl = Math.hypot(vx, vy, vz) || 1;
        vx /= vl; vy /= vl; vz /= vl;
        const s = Math.max(0.012, Math.min(sp, (circ / na) * 1.0)) * 0.62;
        this.surfel(cx + rad * ca, y, cz + rad * sa, ux, 0, uz, vx, vy, vz, s, (lengthHint / nt) * 0.62, res.tone ?? 1, res.edge ?? 0, res.alpha ?? 1, res.mat);
      }
    }
  }

  /** a soft ellipsoid shell of round surfels (foliage, heads, bundles) */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, n: number, size: number, tone = 1, mat?: Mat, shell = 0.7) {
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, z = 0, d = 2;
      while (d > 1 || d < 1e-6) { x = this.r() * 2 - 1; y = this.r() * 2 - 1; z = this.r() * 2 - 1; d = x * x + y * y + z * z; }
      const l = Math.sqrt(d);
      const k = shell + (1 - shell) * Math.cbrt(this.r());
      const nx = x / l, ny = y / l, nz = z / l;
      // tangents of the sphere at this point
      let tx = -nz, tz = nx, ty = 0;
      if (Math.abs(ny) > 0.9) { tx = 1; ty = 0; tz = 0; }
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      this.surfel(cx + nx * rx * k, cy + ny * ry * k, cz + nz * rz * k, tx, ty, tz, bx, by, bz, size, size, tone * (0.85 + 0.3 * this.r()), 0, 1, mat);
    }
  }
}

/* ---------------- spacing by detail and budget ---------------- */

const DETAIL_SPACING = [0.3, 0.24, 0.19, 0.15, 0.12]; // detail 1..5

/** a rough surface area per generator (m²), for the splat budget */
function areaOf(o: SceneObject, spawn: Vec, forms: Map<string, Form>): number {
  const [w, h, d] = o.size;
  const n = o.arrange?.count ?? o.repeat?.count ?? 1;
  const a = (() => {
    switch (o.kind) {
      case "floor": return w * d + 2 * (w + d) * h;
      case "wall": return 2 * Math.max(w, d) * h + 2 * Math.min(w, d) * h;
      case "archway": return 2 * (w * 0.6 + 1) * h * d * 1.4 + 3 * h * d;
      case "column": return Math.PI * Math.max(w, d) * h * 1.25;
      case "dome": return Math.PI * w * d * 0.9 + (o.position[1] > 0.3 ? Math.PI * w * o.position[1] : 0);
      case "vault": return Math.PI * w * d * 0.6;
      case "tower": return Math.PI * Math.max(w, d) * h * 1.1;
      case "bridge": return w * d * 2.2 + w * h * 2;
      case "garden": return w * d * 3;
      case "figure": return 3;
      case "water": return w * d * 0.35;
      case "canopy": return w * d * 1.2;
      case "stairs": return w * d * 1.4;
      case "roof": return w * d * 1.3;
      case "vessel": return w * d * 2.5 + h * d;
      case "terrain": return terrainLoad(w, d, o.position[0], o.position[2], spawn);
      case "mountain": return (Math.PI * w * Math.hypot(w / 2, h)) / 16; // drawn sparse: it is far away
      case "tree": return w * w * 2.2 + h * 0.6;
      case "rock": return w * d * 2;
      case "fire": return 2.5;
      case "tent": return Math.PI * w * Math.hypot(w / 2, h) * 0.6;
      case "pyramid": return 2 * (w + d) * Math.hypot(Math.max(w, d) / 2, h) * 0.55;
      case "obelisk": return 4 * w * h * 0.8;
      case "house": return 2 * (w + d) * h + w * d * 1.3;
      case "statue": return w * d * 2 + 3;
      case "moon": return (Math.PI * w * w) / 6;
      case "being": return 4 + w * h * 1.5;
      case "form": {
        const f = forms.get(o.form ?? "");
        return f ? f.parts.reduce((s, p) => s + shapeArea(p, o.size), 0) : 0;
      }
    }
  })();
  return a * n;
}

/* ---------------- the compiler ---------------- */

export interface CompileOptions {
  /** the most splats this device should draw (the engine measures and lowers it) */
  budget: number;
}

export function compileManifest(m: Manifest, opts: CompileOptions): Compiled {
  const mats = materials(m);
  const bg = hex(m.style.background);
  const lightDir = (() => { const v = [-0.35, 0.82, 0.45]; const l = Math.hypot(...v); return { lx: v[0] / l, ly: v[1] / l, lz: v[2] / l }; })();
  const light = { ...lightDir, ambient: 0.25 + 0.5 * m.style.ambient, translucency: m.style.translucency };

  // the budget: estimate surfels at each object's own detail, then widen spacing evenly if it would exceed the device's budget
  let est = 0;
  const formMap = new Map((m.forms ?? []).map((f) => [f.id, f]));
  for (const o of m.objects) { const sp = DETAIL_SPACING[o.detail - 1]; est += areaOf(o, m.spawn, formMap) / (sp * sp); }
  if (m.sky) est += 3000;
  // (and where the device has room to spare, draw finer — down to 0.62 of the base spacing)
  const widen = Math.max(0.62, Math.sqrt(est / Math.max(20_000, opts.budget)));

  const ctx: GenCtx = { spawn: m.spawn, seed: m.seed };
  const layers: CompiledLayer[] = [];
  const walkable: Walkable[] = [];
  const colliders: Collider[] = [];
  const anchors: Record<string, Vec> = {};

  // the ground under arranged things: terrains first, so a ring of crystals or a scatter of stones follows the land
  const terrains = m.objects.filter((o) => o.kind === "terrain");
  const terrainAt = (x: number, z: number): number | null => {
    let best: number | null = null;
    for (const t of terrains) {
      const lx = x - t.position[0], lz = z - t.position[2];
      if (Math.abs(lx) > t.size[0] / 2 || Math.abs(lz) > t.size[2] / 2) continue;
      const y = t.position[1] + terrainLocalHeight(terrainVariant(t), m.seed, t.size[0], t.size[1], t.size[2], lx, lz);
      best = best === null ? y : Math.max(best, y);
    }
    return best;
  };
  const formsById = new Map((m.forms ?? []).map((f) => [f.id, f]));

  for (const o of m.objects) {
    const sp = DETAIL_SPACING[o.detail - 1] * widen;
    const inst = instancesOf(o, m.seed, terrainAt);
    const n = inst.length;
    const [w, h, d] = o.size;
    const tracks = m.tracks.filter((t) => t.objectId === o.id);
    const frameAt = (i: number, figureLocal = false): Frame => (figureLocal ? { px: 0, py: 0, pz: 0, cos: 1, sin: 0, qy: 0, qw: 1 } : yawFrame(inst[i].x, inst[i].y, inst[i].z, inst[i].yaw));
    anchors[o.id] = [o.position[0], o.position[1] + Math.min(5, Math.max(1.2, (o.kind === "form" ? formHeight(formsById.get(o.form ?? ""), o.size) : h) * 0.6)), o.position[2]];

    // walking and collision, declared from the same geometry the surfels are drawn from
    for (let i = 0; i < n; i++) {
      const f = frameAt(i);
      const yaw = inst[i].yaw, cos = f.cos, sin = f.sin;
      const box = (hw: number, hd: number, y0: number, y1: number, ox = 0, oz = 0) =>
        colliders.push({ kind: "box", cx: f.px + ox * cos + oz * sin, cz: f.pz - ox * sin + oz * cos, hw, hd, yaw, y0: f.py + y0, y1: f.py + y1 });
      switch (o.kind) {
        case "floor": walkable.push({ cx: f.px, cz: f.pz, hw: w / 2, hd: d / 2, yaw, top: () => f.py + h }); break;
        case "stairs": walkable.push({ cx: f.px, cz: f.pz, hw: w / 2, hd: d / 2, yaw, top: (_lx, lz) => f.py + h * clamp01((d / 2 - lz) / d) }); break;
        case "bridge": {
          const ramp = Math.min(3, w * 0.2);
          walkable.push({ cx: f.px, cz: f.pz, hw: w / 2, hd: d / 2 - 0.25, yaw, top: (lx) => f.py + Math.min(h, h * clamp01((w / 2 - Math.abs(lx)) / ramp)) });
          break;
        }
        case "wall": box(w / 2, d / 2, 0, h); break;
        case "archway": { const p = Math.max(0.3, 0.16 * w); box(p / 2, d / 2, 0, h, -(w / 2 + p / 2), 0); box(p / 2, d / 2, 0, h, w / 2 + p / 2, 0); break; }
        case "column": colliders.push({ kind: "circle", x: f.px, z: f.pz, r: Math.max(w, d) / 2 + 0.15, y0: f.py, y1: f.py + h }); break;
        case "tower": colliders.push({ kind: "circle", x: f.px, z: f.pz, r: (Math.min(w, d) / 2) * 1.15, y0: f.py, y1: f.py + h }); break;
        case "dome": if (f.py < 12) colliders.push({ kind: "circle", x: f.px, z: f.pz, r: (Math.min(w, d) / 2) * 0.95, y0: 0, y1: f.py + h }); break;
        case "garden": box(w / 2, d / 2, 0, h); break;
        case "vessel": box(w / 2, d / 2, -1, h); break;
        case "terrain": {
          const form = terrainVariant(o);
          walkable.push({ cx: f.px, cz: f.pz, hw: w / 2, hd: d / 2, yaw: 0, top: (lx, lz) => f.py + terrainLocalHeight(form, m.seed, w, h, d, lx, lz) });
          break;
        }
        case "tree": colliders.push({ kind: "circle", x: f.px, z: f.pz, r: Math.max(0.2, w * 0.07), y0: f.py, y1: f.py + h }); break;
        case "rock": colliders.push({ kind: "circle", x: f.px, z: f.pz, r: Math.max(w, d) * 0.45, y0: f.py, y1: f.py + h }); break;
        case "fire": colliders.push({ kind: "circle", x: f.px, z: f.pz, r: Math.max(0.5, w * 0.5), y0: f.py, y1: f.py + 1.5 }); break;
        case "tent": case "house": case "pyramid": box(w / 2, d / 2, 0, h); break;
        case "obelisk": case "statue": colliders.push({ kind: "circle", x: f.px, z: f.pz, r: Math.max(w, d) / 2 + 0.1, y0: f.py, y1: f.py + h }); break;
        case "being": if (o.variant !== "orb") colliders.push({ kind: "circle", x: f.px, z: f.pz, r: Math.max(0.3, Math.min(w, d) * 0.4), y0: f.py, y1: f.py + h }); break;
        case "form": {
          const form = formsById.get(o.form ?? "");
          if (form) for (const pt of form.parts) formSolids(pt, o.size, f, inst[i].yaw, walkable, colliders);
          break;
        }
        default: break;
      }
    }

    const mat = tinted(mats[o.material], o.color, o.glow ?? 0);
    const seedOf = (i: number) => (m.seed ^ (hashStr(o.id) * 31 + i * 7919)) >>> 0;
    const body = (o.variant ?? "humanoid") as Body;
    const walker = o.kind === "figure" || (o.kind === "being" && n === 1 && (body === "humanoid" || body === "tall" || body === "winged" || body === "quadruped"));

    if (walker) {
      layers.push({
        id: o.id,
        kind: o.kind,
        tracks,
        figure: { height: h },
        origin: [o.position[0], o.position[1], o.position[2]],
        build: (sink) => {
          const P = new Painter(sink, frameAt(0, true), mat, light, rng(seedOf(0)), Math.min(sp, 0.06));
          if (o.kind === "figure") figureGen(P, w, h, o.pose !== undefined ? (o.pose || 0.4) : d, mats);
          else beingGen(P, body, w, h, d, o.pose ?? 0, mats, mat);
        },
      });
      continue;
    }

    layers.push({
      id: o.id,
      kind: o.kind,
      tracks,
      origin: [o.position[0], o.position[1], o.position[2]],
      build: (sink) => {
        for (let i = 0; i < n; i++) {
          const P = new Painter(sink, frameAt(i), mat, light, rng(seedOf(i)), sp);
          if (o.kind === "form") {
            const form = formsById.get(o.form ?? "");
            if (form) drawForm(P, form, o.size, mats, seedOf(i));
          } else if (o.kind === "being") beingGen(P, body, w, h, d, o.pose ?? 0, mats, mat);
          else GENERATORS[o.kind as Exclude<Kind, "form" | "being">](P, w, h, d, o, mats, i, ctx);
        }
      },
    });
  }

  // the sky the Mirror asked for: bodies, nebula, aurora, far stars — its own light, no haze
  if (m.sky) {
    const sky = m.sky;
    layers.push({ id: "sky", kind: "moon", tracks: [], origin: [m.spawn[0], 0, m.spawn[2]], build: (sink) => skyGen(sink, sky, m, mats, light) });
  }

  // walk paths are walkable corridors too (the manifest's own promise of where one can go)
  const corridors = m.walkPaths.flatMap((p) => p.slice(1).map((b, i) => ({ a: p[i], b, r: 1.1 })));

  // spawn: as written if it stands somewhere walkable, else the first path's first point
  const spawn: Vec = [...m.spawn];
  const tour: Vec[] = m.walkPaths.length ? m.walkPaths.flatMap((p, i) => (i === 0 ? p : p.slice(1))) : [m.spawn, [m.spawn[0], m.spawn[1], m.spawn[2] - 10]];

  const atmosphere = (sink: Sink) => {
    const r = rng(m.seed + 99);
    // the extent of the scene
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const o of m.objects) {
      const n = o.repeat?.count ?? 1;
      for (const i of [0, n - 1]) {
        const x = o.position[0] + (o.repeat?.step[0] ?? 0) * i, z = o.position[2] + (o.repeat?.step[2] ?? 0) * i;
        const e = Math.max(o.size[0], o.size[2]) / 2 + (o.arrange ? Math.max(o.arrange.radius, o.arrange.spacing * Math.sqrt(o.arrange.count)) : 0);
        x0 = Math.min(x0, x - e); x1 = Math.max(x1, x + e); z0 = Math.min(z0, z - e); z1 = Math.max(z1, z + e);
      }
    }
    const gold = hex(m.style.palette[1] ?? "#D9BA86"), pearl = hex(m.style.palette[0]), haze = mix(hex("#7895AC"), bg, 0.35);
    const area = (x1 - x0 + 10) * (z1 - z0 + 10);
    const motes = Math.min(9000, Math.round(area * 4));
    for (let i = 0; i < motes; i++) {
      const c = r() < 0.5 ? gold : pearl;
      const s = 0.008 + r() * 0.014;
      sink.push(x0 - 5 + r() * (x1 - x0 + 10), r() * 9, z0 - 5 + r() * (z1 - z0 + 10), s, s, s, 0, 0, 0, 1, 0.3 + r() * 0.5, c[0], c[1], c[2]);
    }
    const banks = Math.min(260, Math.round(area / 14));
    for (let i = 0; i < banks; i++) {
      const s = 1.5 + r() * 3;
      sink.push(x0 - 8 + r() * (x1 - x0 + 16), 0.1 + r() * 1.2, z0 - 8 + r() * (z1 - z0 + 16), s, s * 0.18, s, 0, 0, 0, 1, 0.015 + r() * 0.03, haze[0], haze[1], haze[2]);
    }
  };

  return {
    layers,
    atmosphere,
    walkable,
    corridors,
    colliders,
    anchors,
    spawn,
    tour,
    background: bg,
    duration: m.sceneDuration,
    estimate: Math.round(est / (widen * widen)),
  };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* ---------------- the generators (local frame: x across, y up, z along; base centre at the origin) ---------------- */

interface GenCtx { spawn: Vec; seed: number }
type Gen = (P: Painter, w: number, h: number, d: number, o: SceneObject, mats: Record<Material, Mat>, index: number, ctx: GenCtx) => void;

/** ashlar masonry: courses of blocks with darker mortar creases */
const masonry = (u: number, v: number, course = 0.42, block = 0.85) => {
  const row = Math.floor(v / course);
  const off = (row % 2) * block * 0.5;
  const fu = ((u + off) % block) / block, fv = (v % course) / course;
  const joint = fu < 0.05 || fv < 0.08;
  const stoneTone = 0.82 + 0.3 * noise3(Math.floor((u + off) / block) * 3.1, row * 1.7, 2);
  return joint ? 0.45 : stoneTone;
};

const floorGen: Gen = (P, w, h, d) => {
  // the top: irregular paving slabs in running bond, joints dark; the sides plain stone
  P.quad(-w / 2, h, d / 2, w, 0, 0, 0, 0, -d, (a, b) => {
    const x = a * w, z = b * d;
    const rowH = 0.62;
    const row = Math.floor(z / rowH + 0.25 * noise3(x * 0.6, 0, z * 0.6));
    const len = 0.7 + 0.5 * noise3(row * 2.3, 1, 0);
    const off = (row % 3) * 0.37;
    const fx = ((x + off) % len) / len, fz = ((z / rowH) % 1 + 1) % 1;
    const joint = fx < 0.05 || fx > 0.97 || fz < 0.06;
    const tone = joint ? 0.42 : 0.78 + 0.32 * noise3(Math.floor((x + off) / len) * 1.9, row * 1.3, 5);
    return { tone, edge: joint ? 0 : 0.05 };
  });
  for (const [ox, oz, ux, uz] of [[-w / 2, d / 2, w, 0], [w / 2, -d / 2, -w, 0], [w / 2, d / 2, 0, -d], [-w / 2, -d / 2, 0, d]] as const) {
    P.quad(ox, 0, oz, ux, 0, uz, 0, h, 0, () => ({ tone: 0.7 }), 1.3);
  }
};

const wallGen: Gen = (P, w, h, d, o) => {
  // the thin axis is the thickness; the long axis carries the openings
  const alongX = w >= d;
  const L = alongX ? w : d, T = alongX ? d : w;
  const bays = Math.max(1, Math.round(L / 2.1));
  const bayW = L / bays;
  const openings: { u0: number; u1: number; v0: number; v1: number; arch: number }[] = [];
  if (h >= 3 && L >= 1.6) {
    for (let b = 0; b < bays; b++) {
      const uc = (b + 0.5) * bayW;
      // a doorway in the middle bay at the foot of tall, detailed walls
      if (o.detail >= 4 && b === Math.floor(bays / 2) && L >= 2.6 && h >= 3.2) {
        const ow = Math.min(1.3, bayW * 0.5);
        openings.push({ u0: uc - ow / 2, u1: uc + ow / 2, v0: 0, v1: 2.3, arch: ow / 2 });
      }
      for (let v = 2.9; v + 1.6 < h - 0.4; v += 2.8) {
        const ow = Math.min(0.85, bayW * 0.38);
        openings.push({ u0: uc - ow / 2, u1: uc + ow / 2, v0: v, v1: v + 1.25, arch: ow / 2 });
      }
    }
  }
  const inOpening = (u: number, v: number) => {
    for (const op of openings) {
      if (u < op.u0 || u > op.u1 || v < op.v0) continue;
      const cx = (op.u0 + op.u1) / 2;
      if (v <= op.v1) return op;
      if (Math.hypot(u - cx, v - op.v1) <= op.arch) return op;
    }
    return null;
  };
  const nearOpening = (u: number, v: number) => {
    let m = 9;
    for (const op of openings) {
      const cx = (op.u0 + op.u1) / 2;
      const dx = Math.max(op.u0 - u, u - op.u1, 0);
      const dy = v > op.v1 ? Math.max(0, Math.hypot(u - cx, v - op.v1) - op.arch) : Math.max(op.v0 - v, 0);
      m = Math.min(m, Math.hypot(dx, dy));
    }
    return m;
  };
  const face = (a: number, b: number) => {
    const u = a * L, v = b * h;
    if (inOpening(u, v)) return null;
    const near = nearOpening(u, v);
    const cornice = v > h - 0.35 ? 1.15 : 1;
    return { tone: masonry(u, v) * cornice, edge: near < 0.14 ? 1 - near / 0.14 : 0 };
  };
  if (alongX) {
    P.quad(-w / 2, 0, d / 2, w, 0, 0, 0, h, 0, face); // front (+z)
    P.quad(w / 2, 0, -d / 2, -w, 0, 0, 0, h, 0, (a, b) => face(1 - a, b)); // back
  } else {
    P.quad(w / 2, 0, d / 2, 0, 0, -d, 0, h, 0, face); // +x side
    P.quad(-w / 2, 0, -d / 2, 0, 0, d, 0, h, 0, (a, b) => face(1 - a, b));
  }
  // the reveals: each opening's sides and arch soffit through the thickness
  for (const op of openings) {
    const cx = (op.u0 + op.u1) / 2;
    const pt = (u: number): [number, number] => (alongX ? [u - L / 2, 0] : [0, L / 2 - u]);
    const thick = (u: number, v: number, du: number, dv: number) => {
      const [x, z] = pt(u);
      const [tx, tz] = alongX ? [0, -T] : [-T, 0];
      const [ux, uz] = alongX ? [du, 0] : [0, -du];
      P.quad(x + (alongX ? 0 : T / 2), v, z + (alongX ? T / 2 : 0), tx, 0, tz, ux, dv, uz, () => ({ tone: 0.55, edge: 0.25 }), 0.8);
    };
    thick(op.u0, op.v0, 0, op.v1 - op.v0);
    thick(op.u1, op.v0, 0, op.v1 - op.v0);
    const segs = 8;
    for (let k = 0; k < segs; k++) {
      const a0 = Math.PI * (k / segs), a1 = Math.PI * ((k + 1) / segs);
      const u0 = cx + Math.cos(a0) * op.arch, v0 = op.v1 + Math.sin(a0) * op.arch;
      const u1 = cx + Math.cos(a1) * op.arch, v1 = op.v1 + Math.sin(a1) * op.arch;
      thick(u0, v0, u1 - u0, v1 - v0);
    }
  }
  // the top and the ends
  P.quad(-w / 2, h, d / 2, w, 0, 0, 0, 0, -d, () => ({ tone: 1.1, edge: 0.6 }));
  if (alongX) {
    P.quad(-w / 2, 0, -d / 2, 0, 0, d, 0, h, 0, (_a, b) => ({ tone: masonry(0, b * h) }));
    P.quad(w / 2, 0, d / 2, 0, 0, -d, 0, h, 0, (_a, b) => ({ tone: masonry(0, b * h) }));
  } else {
    P.quad(w / 2, 0, -d / 2, -w, 0, 0, 0, h, 0, (_a, b) => ({ tone: masonry(0, b * h) }));
    P.quad(-w / 2, 0, d / 2, w, 0, 0, 0, h, 0, (_a, b) => ({ tone: masonry(0, b * h) }));
  }
};

const archwayGen: Gen = (P, w, h, d, _o, mats) => {
  // clear span w between two piers; a semicircular ring of voussoirs; the soffit under it; spandrels to a straight top
  const p = Math.max(0.3, 0.16 * w);
  const r = w / 2;
  const spring = Math.max(0.4, h - r);
  const ring = 0.22 + p * 0.35;
  const top = spring + r + ring + 0.25;
  const half = w / 2 + p;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -half : r, x1 = s < 0 ? -r : half;
    P.box(x0, 0, -d / 2, x1, spring, d / 2, (a, b, lu, lv) => {
      const v = b * lv;
      const plinth = v < 0.35 ? 1.1 : 1;
      const impost = Math.abs(v - (spring - 0.15)) < 0.12;
      return { tone: masonry(a * lu, v, 0.5, 0.6) * plinth, edge: impost ? 0.8 : 0 };
    }, ["top", "bottom"]);
    // the impost moulding: a slightly proud band at the springing
    P.box(x0 - 0.05, spring - 0.22, -d / 2 - 0.05, x1 + 0.05, spring, d / 2 + 0.05, () => ({ tone: 1.15, edge: 0.7 }), ["bottom"]);
  }
  // the ring (front and back faces), with voussoir joints and a keystone in gold
  const nv = 13;
  for (const zf of [d / 2, -d / 2]) {
    P.quad(-half, spring, zf, 2 * half, 0, 0, 0, top - spring, 0, (a, b) => {
      const x = -half + a * 2 * half, y = spring + b * (top - spring);
      const rr = Math.hypot(x, y - spring);
      if (rr < r && y > spring - 1e-3) return null; // the opening
      const inRing = rr >= r && rr <= r + ring;
      if (inRing) {
        const ang = Math.atan2(y - spring, x);
        const seg = (ang / Math.PI) * nv;
        const joint = Math.abs(seg - Math.round(seg)) < 0.06;
        const key = Math.abs(ang - Math.PI / 2) < Math.PI / nv / 2;
        return { tone: joint ? 0.5 : key ? 1.25 : 1.08, edge: rr - r < 0.07 ? 1 : rr > r + ring - 0.06 ? 0.7 : 0.1, mat: key ? mats.gold : undefined };
      }
      return { tone: masonry(x + half, y, 0.42, 0.7) * 0.95 };
    });
  }
  // the soffit (the arch's underside), through the depth
  const segs = Math.max(10, Math.round((Math.PI * r) / P.sp));
  for (let k = 0; k < segs; k++) {
    const a0 = Math.PI * (k / segs), a1 = Math.PI * ((k + 1) / segs);
    const x0 = Math.cos(a0) * r, y0 = spring + Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r, y1 = spring + Math.sin(a1) * r;
    P.quad(x0, y0, d / 2, x1 - x0, y1 - y0, 0, 0, 0, -d, (_a, b) => ({ tone: 0.78, edge: b < 0.06 || b > 0.94 ? 0.9 : 0 }), 0.9);
  }
  // the top of the arch block and its cornice
  P.quad(-half, top, d / 2, 2 * half, 0, 0, 0, 0, -d, () => ({ tone: 1.15, edge: 0.5 }));
  P.box(-half - 0.08, top, -d / 2 - 0.08, half + 0.08, top + 0.18, d / 2 + 0.08, () => ({ tone: 1.2, edge: 0.8 }), ["bottom"]);
  void h;
};

const columnGen: Gen = (P, w, h, d) => {
  const R = Math.max(w, d) / 2;
  const baseH = Math.min(0.35, h * 0.08), capH = Math.min(0.5, h * 0.1);
  // plinth and torus base
  P.box(-R * 1.35, 0, -R * 1.35, R * 1.35, baseH * 0.5, R * 1.35, () => ({ tone: 1.05, edge: 0.4 }), ["bottom"]);
  P.revolve(0, 0, (t) => [R * (1.15 + 0.12 * Math.sin(t * Math.PI)), baseH * 0.5 + t * baseH * 0.5], 0, Math.PI * 2, baseH * 1.6, () => ({ tone: 1.1, edge: 0.5 }));
  // the fluted, gently tapering shaft
  const shaft0 = baseH, shaft1 = h - capH;
  P.revolve(0, 0, (t) => [R * (1 - 0.13 * t), shaft0 + t * (shaft1 - shaft0)], 0, Math.PI * 2, shaft1 - shaft0, (t, ang) => {
    const fl = Math.cos(ang * 20);
    return { tone: 0.88 + 0.16 * fl, edge: fl > 0.92 ? 0.45 : 0 };
  });
  // echinus and abacus (the capital)
  P.revolve(0, 0, (t) => [R * (0.87 + 0.45 * Math.sin(t * Math.PI * 0.5)), shaft1 + t * capH * 0.6], 0, Math.PI * 2, capH, () => ({ tone: 1.12, edge: 0.55 }));
  P.box(-R * 1.4, h - capH * 0.4, -R * 1.4, R * 1.4, h, R * 1.4, () => ({ tone: 1.18, edge: 0.75 }));
};

const domeGen: Gen = (P, w, h, d, o, mats) => {
  const R = Math.min(w, d) / 2;
  // the shell: meridian ribs and rings in gold-white, a lantern at the crown
  P.revolve(0, 0, (t) => [R * Math.cos((t * Math.PI) / 2) + 0.001, h * Math.sin((t * Math.PI) / 2)], 0, Math.PI * 2, (Math.PI * (R + h)) / 4, (t, ang) => {
    const rib = Math.abs(((ang / (Math.PI * 2)) * 16) % 1 - 0.5) > 0.46;
    const ringB = Math.abs((t * 6) % 1 - 0.5) > 0.46;
    if (t > 0.93) return null; // the oculus
    return { tone: rib || ringB ? 1.2 : 0.92, edge: rib ? 0.8 : ringB ? 0.5 : 0 };
  });
  P.revolve(0, 0, (t) => [R * 0.22, h * 0.97 + t * h * 0.16], 0, Math.PI * 2, h * 0.16, () => ({ tone: 1.2, edge: 0.6, mat: mats.gold }));
  P.revolve(0, 0, (t) => [R * 0.24 * (1 - t), h * 1.13 + t * h * 0.12], 0, Math.PI * 2, h * 0.12, () => ({ tone: 1.25, edge: 0.8, mat: mats.gold }));
  // a cornice ring at the base
  P.revolve(0, 0, (t) => [R * (1.04 + 0.05 * Math.sin(t * Math.PI)), -0.25 + t * 0.3], 0, Math.PI * 2, 0.35, () => ({ tone: 1.2, edge: 0.7, mat: mats.stone }));
  // a dome held in the air gets its drum, down to the ground, with arched windows
  const lift = o.position[1];
  if (lift > 0.3) {
    P.revolve(0, 0, (t) => [R * 0.98, -lift + t * lift], 0, Math.PI * 2, lift, (t, ang) => {
      const y = t * lift;
      const bay = ((ang / (Math.PI * 2)) * 12) % 1;
      const winY0 = lift * 0.45, winY1 = lift * 0.8;
      if (Math.abs(bay - 0.5) < 0.16 && y > winY0 && y < winY1 + 0.25 * (1 - Math.abs(bay - 0.5) / 0.16)) return null;
      const pil = Math.abs(bay - 0.5) > 0.44;
      return { tone: masonry(ang * R, y) * (pil ? 1.1 : 1), edge: pil ? 0.4 : 0, mat: mats.stone };
    });
  }
  void w; void d;
};

const vaultGen: Gen = (P, w, h, d, _o, mats) => {
  // an elliptical barrel over the span w (local x), rise h, length d (local z): coffers between ribs, gold on the transverse ribs
  const a = w / 2;
  const nArc = Math.max(12, Math.round((Math.PI * (a + h)) / 2 / P.sp));
  for (let k = 0; k < nArc; k++) {
    const t0 = Math.PI * (k / nArc), t1 = Math.PI * ((k + 1) / nArc);
    const x0 = Math.cos(t0) * a, y0 = Math.sin(t0) * h, x1 = Math.cos(t1) * a, y1 = Math.sin(t1) * h;
    P.quad(x0, y0, d / 2, x1 - x0, y1 - y0, 0, 0, 0, -d, (_aa, b) => {
      const cofU = ((k / nArc) * 9) % 1, cofV = (b * Math.max(1, Math.round(d / 1.3))) % 1;
      const ribT = b < 0.07 || b > 0.93;
      const frame = cofU < 0.12 || cofV < 0.12;
      return { tone: ribT ? 1.25 : frame ? 1.05 : 0.72, edge: ribT ? 0.9 : frame ? 0.35 : 0, mat: ribT ? mats.gold : undefined };
    });
  }
  // the transverse rib faces at both ends
  for (const zf of [d / 2, -d / 2]) {
    for (let k = 0; k < nArc; k++) {
      const t0 = Math.PI * (k / nArc), t1 = Math.PI * ((k + 1) / nArc);
      const x0 = Math.cos(t0) * a, y0 = Math.sin(t0) * h, x1 = Math.cos(t1) * a, y1 = Math.sin(t1) * h;
      // the rib band: 0.3 m outward from the curve (the radial direction of the ellipse)
      const rx = Math.cos(t0) / a, ry = Math.sin(t0) / h, rl = Math.hypot(rx, ry) || 1;
      P.quad(x0, y0, zf, x1 - x0, y1 - y0, 0, (rx / rl) * 0.3, (ry / rl) * 0.3, 0, () => ({ tone: 1.2, edge: 0.8, mat: mats.gold }), 0.8);
    }
  }
};

const towerGen: Gen = (P, w, h, d, _o, mats) => {
  const R = Math.min(w, d) / 2;
  // podium, a tapering shaft with spiralling lit windows, ringed balconies, and a spire
  P.revolve(0, 0, (t) => [R * 1.3, t * h * 0.06], 0, Math.PI * 2, h * 0.06, () => ({ tone: 1, edge: 0.3 }));
  P.revolve(0, 0, (t) => [R * (1 - 0.45 * t), h * 0.06 + t * h * 0.74], 0, Math.PI * 2, h * 0.74, (t, ang) => {
    const spiral = ((ang / (Math.PI * 2)) + t * 6) % 1;
    const win = spiral > 0.42 && spiral < 0.5 && ((t * 40) % 1) < 0.7;
    const mull = Math.abs(((ang / (Math.PI * 2)) * 24) % 1 - 0.5) > 0.45;
    return win ? { tone: 1.5, edge: 0.9, mat: mats.gold } : { tone: mull ? 1.1 : 0.86, edge: mull ? 0.45 : 0 };
  });
  for (const k of [0.3, 0.52, 0.72]) {
    const y = h * (0.06 + 0.74 * k);
    const rr = R * (1 - 0.45 * k);
    P.revolve(0, 0, (t) => [rr + t * R * 0.55, y], 0, Math.PI * 2, R * 0.55, () => ({ tone: 1.15, edge: 0.4 }));
    P.revolve(0, 0, (t) => [rr + R * 0.55, y + t * 0.9], 0, Math.PI * 2, 0.9, (t) => (t > 0.85 || ((t * 9) % 1) < 0.15 ? { tone: 1.25, edge: 0.8, mat: mats.gold } : null));
  }
  P.revolve(0, 0, (t) => [R * 0.55 * (1 - t) + 0.02, h * 0.8 + t * h * 0.2], 0, Math.PI * 2, h * 0.2, (t) => ({ tone: 1.1 + t * 0.4, edge: 0.6 }));
};

const bridgeGen: Gen = (P, w, h, d, _o, mats) => {
  // a deck along local x, rising on ramps to height h; a shallow arch beneath; railings with a gold handrail
  const ramp = Math.min(3, w * 0.2);
  const deckY = (x: number) => Math.min(h, h * clamp01((w / 2 - Math.abs(x)) / ramp));
  const nx = Math.max(4, Math.round(w / P.sp));
  for (let i = 0; i < nx; i++) {
    const x0 = -w / 2 + (i / nx) * w, x1 = -w / 2 + ((i + 1) / nx) * w;
    P.quad(x0, deckY(x0), d / 2, x1 - x0, deckY(x1) - deckY(x0), 0, 0, 0, -d, (_a, b) => ({ tone: (Math.floor(b * d / 0.5) % 2 ? 0.9 : 1.02), edge: b < 0.05 || b > 0.95 ? 0.6 : 0 }));
  }
  // the arch beneath (both faces)
  for (const zf of [d / 2 - 0.05, -d / 2 + 0.05]) {
    P.quad(-w / 2 + ramp, 0, zf, w - 2 * ramp, 0, 0, 0, h, 0, (a, b) => {
      const x = (a - 0.5) * (w - 2 * ramp);
      const span = (w - 2 * ramp) / 2;
      const archY = h * 0.75 * Math.sqrt(Math.max(0, 1 - (x / span) ** 2));
      const y = b * h;
      if (y < archY) return null;
      return { tone: masonry(a * w, y, 0.35, 0.6), edge: y - archY < 0.12 ? 1 : 0 };
    });
  }
  // railings: posts and a handrail on both sides
  for (const zs of [d / 2 - 0.1, -d / 2 + 0.1]) {
    for (let x = -w / 2 + 0.2; x < w / 2; x += 0.6) {
      const y0 = deckY(x);
      P.quad(x, y0, zs, 0.06, 0, 0, 0, 1.0, 0, () => ({ tone: 1.1, edge: 0.4 }), 0.5);
    }
    for (let i = 0; i < nx; i++) {
      const x0 = -w / 2 + (i / nx) * w, x1 = -w / 2 + ((i + 1) / nx) * w;
      P.quad(x0, deckY(x0) + 1.0, zs, x1 - x0, deckY(x1) - deckY(x0), 0, 0, 0.08, 0, () => ({ tone: 1.3, edge: 1, mat: mats.gold }), 0.6);
    }
  }
};

const gardenGen: Gen = (P, w, h, d, _o, mats) => {
  // a stone kerb, soil, shrubs and a few small trees; sparks of flowers
  P.box(-w / 2, 0, -d / 2, w / 2, 0.35, d / 2, () => ({ tone: 1, edge: 0.3, mat: mats.stone }), ["bottom"]);
  const r = P.r;
  const area = w * d;
  const clumps = Math.max(3, Math.round(area * 1.2));
  for (let i = 0; i < clumps; i++) {
    const x = (r() - 0.5) * (w - 0.4), z = (r() - 0.5) * (d - 0.4);
    const s = 0.3 + r() * 0.35;
    P.blob(x, 0.35 + s * 0.6, z, s, s * 0.7, s, Math.round(60 * s / (P.sp / 0.15)), Math.max(0.035, P.sp * 0.35));
  }
  const trees = Math.max(1, Math.round(area / 6));
  for (let i = 0; i < trees; i++) {
    const x = (r() - 0.5) * (w - 1), z = (r() - 0.5) * (d - 1);
    const th = Math.max(1.2, h * (0.7 + 0.3 * r()));
    P.revolve(x, z, (t) => [0.07 * (1 - t * 0.5), 0.35 + t * th * 0.6], 0, Math.PI * 2, th * 0.6, () => ({ tone: 0.8, mat: mats.wood }), 0.6);
    for (let k = 0; k < 4; k++) P.blob(x + (r() - 0.5) * 0.6, 0.35 + th * (0.65 + r() * 0.3), z + (r() - 0.5) * 0.6, 0.55, 0.42, 0.55, Math.round(140 / (P.sp / 0.15)), Math.max(0.04, P.sp * 0.4));
  }
  for (let i = 0; i < area * 6; i++) {
    const c = r() < 0.5 ? mats.gold : mats.pearl;
    P.surfel((r() - 0.5) * w * 0.9, 0.45 + r() * 0.5, (r() - 0.5) * d * 0.9, 1, 0, 0, 0, 1, 0, 0.02, 0.02, 1.3, 0.6, 1, c);
  }
};

const waterGen: Gen = (P, w, _h, d) => {
  // a dark surface with restrained highlights; the shore edges brighter
  P.quad(-w / 2, 0, d / 2, w, 0, 0, 0, 0, -d, (a, b) => {
    const x = a * w, z = b * d;
    const glint = Math.pow(noise3(x * 0.9, 3, z * 0.4), 6) * 3;
    return { tone: 0.75 + glint, edge: Math.min(a, 1 - a, b, 1 - b) * Math.min(w, d) < 0.3 ? 0.6 : 0, alpha: 0.85 };
  }, 1.5);
};

const canopyGen: Gen = (P, w, h, d, o, mats) => {
  // a sagging cloth with stripes, on four poles down to the ground
  const nx = Math.max(3, Math.round(w / P.sp)), nz = Math.max(3, Math.round(d / P.sp));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const a = (i + P.r()) / nx, b = (j + P.r()) / nz;
      const sag = Math.sin(a * Math.PI) * Math.sin(b * Math.PI) * Math.max(0.08, h * 0.6);
      const stripe = Math.floor(b * d / 0.32) % 2 ? 0.82 : 1.08;
      const edge = Math.min(a, 1 - a, b, 1 - b) < 0.04 ? 0.9 : 0;
      P.surfel(-w / 2 + a * w, -sag, -d / 2 + b * d, 1, 0, 0, 0, 0, -1, (w / nx) * 0.65, (d / nz) * 0.65, stripe, edge);
    }
  }
  const ground = -o.position[1];
  if (ground < -0.3) {
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
      P.revolve(x, z, (t) => [0.03, ground + t * -ground], 0, Math.PI * 2, -ground, () => ({ tone: 1, edge: 0.3, mat: mats.wood, alpha: 0.7 }), 0.4);
    }
  }
};

const stairsGen: Gen = (P, w, h, d) => {
  // steps rising toward -z over the depth
  const steps = Math.max(2, Math.round(h / 0.17));
  const run = d / steps, rise = h / steps;
  for (let s = 0; s < steps; s++) {
    const z = d / 2 - s * run;
    P.quad(-w / 2, s * rise, z, w, 0, 0, 0, rise, 0, () => ({ tone: 0.82, edge: 0.3 }), 0.8);
    P.quad(-w / 2, (s + 1) * rise, z, w, 0, 0, 0, 0, -run, () => ({ tone: 1.05, edge: 0.15 }), 0.9);
  }
  for (const xs of [-w / 2, w / 2]) P.quad(xs, 0, d / 2, 0, 0, -d, 0, h, 0, (a, b) => (b > a * 1.02 + 0.02 ? null : { tone: 0.85 }));
};

const roofGen: Gen = (P, w, h, d, _o, mats) => {
  // a gabled roof, ridge along the longer side, tiles in courses, eaves bright
  const alongZ = d >= w;
  const span = alongZ ? w : d, len = alongZ ? d : w;
  for (const s of [-1, 1]) {
    const tile = (a: number, b: number) => {
      const course = Math.floor(a * span / 2 / 0.24);
      const t = (Math.floor(b * len / 0.32) + course) % 2 ? 0.86 : 1.02;
      return { tone: t, edge: a < 0.04 ? 0.9 : a > 0.97 ? 0.7 : 0, mat: mats.stone };
    };
    if (alongZ) P.quad(s * (w / 2 + 0.3), 0, d / 2, -s * (w / 2 + 0.3), h, 0, 0, 0, -d, tile);
    else P.quad(w / 2, 0, s * (d / 2 + 0.3), 0, h, -s * (d / 2 + 0.3), -w, 0, 0, tile);
  }
  void len;
};

const vesselGen: Gen = (P, w, h, d, _o, mats) => {
  // a hull along local z (planked, ribbed), a deck, a mast with a yard and a full square sail
  const hullH = Math.min(1.3, h * 0.28);
  const n = Math.max(12, Math.round(d / P.sp));
  for (let i = 0; i < n; i++) {
    const z0 = -d / 2 + (i / n) * d, z1 = -d / 2 + ((i + 1) / n) * d;
    const beam = (z: number) => (w / 2) * Math.sqrt(Math.max(0.02, 1 - (z / (d / 2)) ** 2));
    for (const s of [-1, 1]) {
      P.quad(s * beam(z0) * 0.55, -hullH * 0.3, z0, 0, 0, z1 - z0, s * (beam(z0) - beam(z0) * 0.55), hullH * 1.3, 0, (_a, b) => {
        const plank = Math.floor(b * 7) % 2 ? 0.85 : 1;
        const rib = ((z0 + d / 2) % 0.7) < 0.08;
        return { tone: plank * (rib ? 1.2 : 1), edge: b > 0.92 ? 0.9 : 0, mat: mats.wood };
      }, 0.9);
    }
    P.quad(-beam(z0) * 0.95, hullH, z0, beam(z0) * 1.9, 0, 0, 0, 0, z1 - z0, () => ({ tone: 0.9, mat: mats.wood }), 1.2);
  }
  P.revolve(0, 0, (t) => [0.07 * (1 - t * 0.4), hullH + t * (h - hullH)], 0, Math.PI * 2, h - hullH, () => ({ tone: 1, mat: mats.wood }), 0.6);
  const sailW = w * 1.15, sailTop = h * 0.92, sailBot = hullH + (h - hullH) * 0.3;
  const ns = Math.max(6, Math.round(sailW / P.sp));
  const nh = Math.max(6, Math.round((sailTop - sailBot) / P.sp));
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nh; j++) {
      const a = (i + P.r()) / ns, b = (j + P.r()) / nh;
      const belly = Math.sin(a * Math.PI) * Math.sin(b * Math.PI) * 0.5;
      const seam = ((a * 7) % 1) < 0.06;
      P.surfel(-sailW / 2 + a * sailW, sailBot + b * (sailTop - sailBot), 0.25 + belly, 1, 0, 0, 0, 1, 0, (sailW / ns) * 0.65, ((sailTop - sailBot) / nh) * 0.65, seam ? 1.2 : 1, b > 0.96 || a < 0.03 || a > 0.97 ? 0.8 : 0, 1, mats.fabric);
    }
  }
  P.quad(-sailW / 2 - 0.2, sailTop, 0.25, sailW + 0.4, 0, 0, 0, 0.1, 0, () => ({ tone: 1, edge: 0.6, mat: mats.wood }), 0.5);
};

/**
 * a figure: articulated volumes (head, robe, arms, legs) facing +z, feet at y = 0; draped fabric folds in the robe.
 * pose (carried in the size's depth): <1 standing · 1 seated · 2 kneeling · 3 arms raised · 4 with a staff
 */
function figureGen(P: Painter, w: number, h: number, d: number, mats: Record<Material, Mat>, headMat?: Mat) {
  const pose = d >= 0.95 ? Math.min(4, Math.round(d)) : 0;
  const k = h / 1.75;
  // seated and kneeling bodies are lower; the robe pools on the ground
  const drop = pose === 1 ? 0.5 * k : pose === 2 ? 0.42 * k : 0;
  const shoulder = 1.42 * k - drop, hem = pose === 1 || pose === 2 ? 0.02 : 0.18 * k;
  const flare = pose === 1 || pose === 2 ? 0.17 * k : 0.1 * k;
  P.revolve(0, 0, (t) => [(0.2 * k + (1 - t) * flare), hem + t * (shoulder - hem)], 0, Math.PI * 2, shoulder - hem, (t, ang) => {
    const fold = Math.sin(ang * 7 + t * 5);
    return { tone: 0.9 + 0.18 * fold, edge: fold > 0.85 ? 0.6 : 0, alpha: 0.85 };
  }, 0.5);
  if (pose === 1) {
    // the lap and knees forward, the shins down to the ground
    P.blob(0, 0.42 * k, 0.22 * k, 0.24 * k, 0.09 * k, 0.24 * k, 200, 0.03 * k, 0.95, undefined, 0.8);
    for (const s of [-1, 1]) P.revolve(s * 0.1 * k, 0.42 * k, (t) => [0.05 * k, 0.42 * k * (1 - t)], 0, Math.PI * 2, 0.42 * k, () => ({ tone: 0.85, alpha: 0.75 }), 0.4);
  }
  // head and neck
  P.blob(0, shoulder + 0.18 * k, pose === 2 ? 0.06 * k : 0, 0.1 * k, 0.12 * k, 0.11 * k, 220, 0.025 * k, 1.1, headMat ?? mats.pearl, 0.9);
  P.revolve(0, 0, (t) => [0.05 * k, shoulder + t * 0.08 * k], 0, Math.PI * 2, 0.08 * k, () => ({ tone: 1 }), 0.4);
  P.blob(0, shoulder, 0, 0.24 * k, 0.07 * k, 0.13 * k, 140, 0.03 * k, 1.05, undefined, 0.8);
  // arms
  for (const s of [-1, 1]) {
    const raised = pose === 3;
    if (raised) {
      // lifted toward the sky, opening outward
      const n = Math.max(8, Math.round((0.62 * k) / Math.min(P.sp, 0.05)));
      for (let i = 0; i < n; i++) {
        const t = (i + P.r()) / n;
        for (let j = 0; j < 6; j++) {
          const a = (j / 6) * Math.PI * 2;
          P.surfel(s * (0.27 + t * 0.22) * k + Math.cos(a) * 0.04 * k, shoulder + t * 0.55 * k, Math.sin(a) * 0.04 * k, 1, 0, 0, 0, 1, 0, 0.03 * k, 0.04 * k, 0.95, t > 0.92 ? 0.6 : 0, 0.9);
        }
      }
    } else if (pose === 2 || pose === 1) {
      // hands resting forward
      P.revolve(s * 0.24 * k, 0.08 * k, (t) => [0.045 * k, shoulder - t * 0.5 * k], 0, Math.PI * 2, 0.5 * k, () => ({ tone: 0.95, alpha: 0.9 }), 0.4);
    } else {
      P.revolve(s * 0.27 * k, 0, (t) => [0.045 * k, shoulder - t * 0.62 * k], 0, Math.PI * 2, 0.62 * k, () => ({ tone: 0.95, alpha: 0.9 }), 0.4);
    }
    if (pose === 0 || pose === 3 || pose === 4) P.revolve(s * 0.09 * k, 0, (t) => [0.05 * k, t * (hem + 0.4 * k)], 0, Math.PI * 2, hem + 0.4 * k, () => ({ tone: 0.85, alpha: 0.75 }), 0.4);
  }
  if (pose === 4) P.revolve(0.36 * k, 0.08 * k, (t) => [0.022 * k, t * 2.0 * k], 0, Math.PI * 2, 2.0 * k, (t) => ({ tone: 1.05, edge: t > 0.95 ? 1 : 0.2, mat: mats.wood }), 0.4);
  void w;
}

/* ---------------- landscape ---------------- */

const terrainGen: Gen = (P, w, h, d, o, mats, _i, ctx) => {
  const form = terrainVariant(o);
  const H = (x: number, z: number) => terrainLocalHeight(form, ctx.seed, w, h, d, x, z);
  const grass = form === "meadow" ? mats.foliage : null;
  const C = 4;
  for (let cx = -w / 2; cx < w / 2; cx += C) {
    for (let cz = -d / 2; cz < d / 2; cz += C) {
      const dist = Math.hypot(o.position[0] + cx + C / 2 - ctx.spawn[0], o.position[2] + cz + C / 2 - ctx.spawn[2]);
      const k = 1 + dist / 9;
      const s = P.sp * k;
      const cw = Math.min(C, w / 2 - cx), cd = Math.min(C, d / 2 - cz);
      const nx = Math.max(1, Math.round(cw / s)), nz = Math.max(1, Math.round(cd / s));
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          const x = cx + ((i + P.r()) / nx) * cw, z = cz + ((j + P.r()) / nz) * cd;
          const y = H(x, z);
          const hx = (H(x + 0.25, z) - H(x - 0.25, z)) / 0.5, hz = (H(x, z + 0.25) - H(x, z - 0.25)) / 0.5;
          let tone: number;
          let gl = 0;
          if (form === "dunes") tone = 0.82 + 0.16 * Math.sin(x * 2.6 + z * 0.8 + 3 * noise3(x * 0.2, 1, z * 0.2)) + hx * 0.18;
          else if (form === "rocky" || form === "crater") tone = 0.7 + 0.35 * fbm3(x * 0.5, 3, z * 0.5) + Math.abs(hx + hz) * 0.12;
          else if (form === "terraces") { const step = fract(y / Math.max(0.4, h / 6)); tone = step < 0.08 ? 1.2 : 0.75 + 0.25 * fbm3(x * 0.3, 2, z * 0.3); gl = step < 0.08 ? 0.5 : 0; }
          else if (form === "glass") { const line = fract(x / 3) < 0.03 || fract(z / 3) < 0.03; tone = line ? 1.5 : 0.55 + 0.2 * Math.pow(noise3(x * 0.3, 7, z * 0.3), 4) * 3; gl = line ? 0.6 : 0; }
          else if (form === "ice") { const crack = Math.abs(fbm3(x * 0.6, 4, z * 0.6) - 0.5) < 0.02; tone = crack ? 1.5 : 1.05 + 0.15 * fbm3(x * 0.2, 9, z * 0.2); gl = crack ? 0.6 : 0; }
          else tone = 0.72 + 0.3 * fbm3(x * 0.25, 5, z * 0.25);
          // slopes facing the key light are brighter; crests carry a faint memory edge
          const slope = Math.min(1, Math.hypot(hx, hz));
          const crest = form === "dunes" ? Math.max(0, 1 - Math.abs(hx) * 1.5) * Math.min(1, y / Math.max(0.5, h * 0.6)) * 0.35 : slope * 0.25;
          P.surfel(x, y, z, 1, hx, 0, 0, -hz, -1, (cw / nx) * 0.62, (cd / nz) * 0.62, tone, Math.max(crest, gl), dist > 40 ? 0.75 : 1);
          if (grass && dist < 16 && P.r() < 0.35) {
            const gh = 0.08 + P.r() * 0.16;
            P.surfel(x, y + gh / 2, z, 1, 0, 0, 0, 1, 0, 0.012, gh / 2, 0.9 + P.r() * 0.3, 0.2, 0.9, grass);
          }
        }
      }
    }
  }
};

const mountainGen: Gen = (P, w, h, d, o, mats) => {
  // a far ridge: a rugged, ribbed cone, snow (pearl) on the shoulders, sparse and wide (it lies in the haze)
  const sp = Math.max(P.sp * 3.2, 0.75);
  const R = w / 2, Rz = d / 2;
  const nt = Math.max(6, Math.round(Math.hypot(R, h) / sp));
  const seed = (o.position[0] * 13.1 + o.position[2] * 7.7) % 100;
  for (let i = 0; i < nt; i++) {
    const t = (i + P.r()) / nt;
    const ring = Math.max(3, Math.round((2 * Math.PI * R * (1 - t)) / sp));
    for (let j = 0; j < ring; j++) {
      const ang = ((j + P.r()) / ring) * Math.PI * 2;
      const rib = fbm3(Math.cos(ang) * 2 + seed, t * 3, Math.sin(ang) * 2);
      const rr = Math.pow(1 - t, 1.25) * (0.72 + 0.56 * rib);
      const x = Math.cos(ang) * R * rr, z = Math.sin(ang) * Rz * rr, y = t * h * (0.92 + 0.16 * rib);
      const snow = t > 0.62 + 0.18 * rib;
      const tone = (0.55 + 0.6 * t) * (0.8 + 0.4 * rib);
      P.surfel(x, y, z, -Math.sin(ang), 0, Math.cos(ang), Math.cos(ang) * 0.4, 1, Math.sin(ang) * 0.4, sp * 0.7, sp * 0.7, snow ? 1.25 : tone, rib > 0.7 ? 0.5 : 0, 0.85, snow ? mats.pearl : undefined);
    }
  }
};

const moonGen: Gen = (P, w, _h, _d, o, mats) => {
  // a lit sphere high in the sky with a soft halo; gold makes it the low sun
  const r = w / 2;
  const sun = o.material === "gold";
  const sp = Math.max(P.sp * 2, r / 22);
  const n = Math.round((4 * Math.PI * r * r) / (sp * sp) / 2);
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0, q = 2;
    while (q > 1 || q < 1e-6) { x = P.r() * 2 - 1; y = P.r() * 2 - 1; z = P.r() * 2 - 1; q = x * x + y * y + z * z; }
    const l = Math.sqrt(q); x /= l; y /= l; z /= l;
    if (z < -0.2) continue; // the far side is never seen
    // bright regardless of the scene's key light (a sky body carries its own light); maria as soft darker patches
    const lit = sun ? 2.6 : 1.5 + 0.9 * Math.max(0, x * 0.6 + y * 0.3 + z * 0.75) - 0.6 * Math.pow(noise3(x * 3, y * 3, z * 3), 2);
    let tx = -z, tz = x;
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    P.surfel(x * r, r + y * r, z * r, tx, 0, tz, -x * y, 1 - y * y, -z * y, sp * 0.75, sp * 0.75, lit, z < 0.25 ? 0.6 : 0, 1, sun ? mats.gold : mats.pearl);
  }
  const halo = Math.round(240 * (sun ? 1.6 : 1));
  for (let i = 0; i < halo; i++) {
    const a = P.r() * Math.PI * 2, rr = r * (1.05 + P.r() * (sun ? 1.4 : 0.8));
    const s = r * (0.12 + P.r() * 0.2);
    P.surfel(Math.cos(a) * rr, r + Math.sin(a) * rr, -r * 0.2, 1, 0, 0, 0, 1, 0, s, s, 1.8, 0, 0.16, sun ? mats.gold : mats.pearl);
  }
};

/* ---------------- living things and the things of stories ---------------- */

const TREE_FORMS: Record<string, number> = { broad: 1, conifer: 2, palm: 3, bare: 4, cypress: 5, fungal: 6, crystal: 7, willow: 8 };

/** the trees of other worlds: a great fungus, a tree of crystal, a weeping willow of light */
function strangeTree(P: Painter, form: number, w: number, h: number, o: SceneObject, mats: Record<Material, Mat>) {
  const M = tinted(mats[o.material], o.color, o.glow ?? 0);
  const sub = (shape: Part["shape"], x: number, y: number, z: number, size: Vec, rot: Vec, mat: Mat, over: Partial<Part> = {}) => {
    const f = P.frameOf;
    const fake: Part = part(shape, { at: [x, y, z], size, rot, ...over });
    const { frame } = partFrame(f, fake, [1, 1, 1]);
    SHAPE_GENS[shape](P.inFrame(frame, mat, Math.min(P.sp, Math.max(0.025, Math.min(...size) * 0.4))), size[0], size[1], size[2], fake, 13);
  };
  if (form === 6) {
    // a fungus: a pale stem, a broad cap, glowing gills beneath
    sub("column", 0, 0, 0, [w * 0.18, h * 0.8, w * 0.18], [0, 0, 0], mats.pearl, { taper: 0.8, pattern: "flutes" });
    sub("sphere", 0, h * 0.7, 0, [w, h * 0.45, w], [0, 0, 0], M, { taper: 0.5, pattern: "dots" });
    sub("ring", 0, h * 0.68, 0, [w * 0.9, 0.06, w * 0.9], [0, 0, 0], { ...M, emit: 0.9 });
  } else if (form === 7) {
    // a tree of crystal: a faceted trunk and branches ending in shards
    sub("column", 0, 0, 0, [w * 0.16, h * 0.55, w * 0.16], [0, 0, 0], mats.crystal, { sides: 6, taper: 0.7 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 360;
      sub("crystal", 0, h * (0.45 + 0.07 * (i % 3)), 0, [w * 0.14, h * 0.5, w * 0.14], [a, 35 + (i % 3) * 8, 0], M, { sides: 5 });
    }
  } else {
    // a willow: a short trunk and long falling strands
    sub("column", 0, 0, 0, [w * 0.12, h * 0.6, w * 0.12], [0, 0, 0], mats.wood, { taper: 0.6 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      sub("strand", Math.cos(a) * w * 0.15, h * 0.92, Math.sin(a) * w * 0.15, [0.06, h * 0.75, w * 0.4], [(-a * 180) / Math.PI, 180, 0], M);
    }
  }
}

const treeGen: Gen = (P, w, h, d, o, mats) => {
  const form = o.variant ? TREE_FORMS[o.variant] ?? 1 : Math.max(1, Math.min(5, Math.round(d)));
  if (form >= 6) { strangeTree(P, form, w, h, o, mats); return; }
  const leaf = mats.foliage;
  const leafN = (rx: number, ry: number, rz: number) => Math.max(40, Math.round((4 * Math.PI * ((rx + ry + rz) / 3) ** 2) / (P.sp * P.sp) * 0.9));
  const leafS = Math.max(0.045, P.sp * 0.42);
  if (form === 3) {
    // a palm: a leaning ringed trunk and drooping fronds
    const n = Math.max(8, Math.round(h / Math.min(P.sp, 0.12)));
    const lean = 0.18 * h;
    const at = (t: number) => [lean * t * t, t * h] as const;
    for (let i = 0; i < n; i++) {
      const t = (i + P.r()) / n;
      const [x, y] = at(t);
      const ring = (t * h) % 0.22 < 0.04;
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2 + P.r() * 0.4;
        const rad = 0.13 * (1 - t * 0.35) * (w / 4 + 0.5);
        P.surfel(x + Math.cos(a) * rad, y, Math.sin(a) * rad, -Math.sin(a), 0, Math.cos(a), 0, 1, 0, rad * 0.5, h / n * 0.7, ring ? 1.2 : 0.9, ring ? 0.4 : 0, 1, mats.wood);
      }
    }
    const [tx, ty] = at(1);
    const fronds = 9;
    for (let f = 0; f < fronds; f++) {
      const a = (f / fronds) * Math.PI * 2 + P.r() * 0.3;
      const L = w * (0.45 + P.r() * 0.15);
      const m = Math.max(10, Math.round(L / Math.min(P.sp, 0.08)));
      for (let i = 0; i < m; i++) {
        const t = i / m;
        const px = tx + Math.cos(a) * L * t, pz = Math.sin(a) * L * t, py = ty + Math.sin(t * Math.PI * 0.7) * 0.5 - t * t * 1.4;
        for (const side of [-1, 1]) {
          const leafL = 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.1));
          P.surfel(px - Math.sin(a) * side * leafL * 0.5, py - leafL * 0.3, pz + Math.cos(a) * side * leafL * 0.5, Math.cos(a), 0, Math.sin(a), -Math.sin(a) * side, -0.5, Math.cos(a) * side, 0.06, leafL * 0.5 + 0.02, 0.9 + P.r() * 0.3, t > 0.9 ? 0.5 : 0.1, 1, leaf);
        }
      }
    }
    return;
  }
  const trunkH = form === 2 ? h * 0.25 : form === 5 ? h * 0.12 : h * 0.45;
  const trunkR = Math.max(0.08, w * 0.06);
  P.revolve(0, 0, (t) => [trunkR * (1 - t * 0.45), t * (form === 4 ? h * 0.75 : trunkH + 0.3)], 0, Math.PI * 2, form === 4 ? h * 0.75 : trunkH + 0.3, (t, ang) => ({ tone: 0.75 + 0.2 * Math.sin(ang * 9 + t * 4), mat: mats.wood }), 0.6);
  if (form === 2) {
    // a conifer: stacked skirts narrowing upward
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const y0 = trunkH + (i / tiers) * (h - trunkH) * 0.85, y1 = y0 + (h - trunkH) * 0.32;
      const R = (w / 2) * (1 - i / (tiers + 0.6));
      P.revolve(0, 0, (t) => [R * (1 - t) + 0.02, y0 + t * (y1 - y0)], 0, Math.PI * 2, Math.hypot(R, y1 - y0), (t, ang) => ({ tone: 0.75 + 0.35 * t + 0.1 * Math.sin(ang * 13), edge: t < 0.06 ? 0.5 : 0, mat: leaf }), 0.9);
    }
    return;
  }
  if (form === 5) {
    // a cypress: one tall, narrow flame of leaves
    P.blob(0, trunkH + (h - trunkH) / 2, 0, w * 0.28, (h - trunkH) / 2, w * 0.28, leafN(w * 0.28, h / 2, w * 0.28), leafS, 0.9, leaf, 0.55);
    return;
  }
  if (form === 4) {
    // bare: branches as luminous strokes
    for (let b = 0; b < 7; b++) {
      const a = P.r() * Math.PI * 2, y0 = h * (0.35 + P.r() * 0.35), L = w * (0.3 + P.r() * 0.25);
      const m = Math.max(6, Math.round(L / 0.06));
      for (let i = 0; i < m; i++) {
        const t = i / m;
        P.surfel(Math.cos(a) * L * t, y0 + t * L * 0.6, Math.sin(a) * L * t, Math.cos(a), 0.6, Math.sin(a), -Math.sin(a), 0, Math.cos(a), 0.035, 0.03 * (1 - t) + 0.01, 1, t > 0.8 ? 0.7 : 0.2, 1, mats.wood);
      }
    }
    return;
  }
  // broadleaf: a rounded crown of clustered masses
  const cr = w / 2, cy = trunkH + (h - trunkH) * 0.55;
  const clusters = 6;
  for (let i = 0; i < clusters; i++) {
    const a = (i / clusters) * Math.PI * 2 + P.r();
    const off = i === 0 ? 0 : cr * 0.45;
    const rx = cr * (i === 0 ? 0.75 : 0.5), ry = (h - trunkH) * (i === 0 ? 0.42 : 0.3);
    P.blob(Math.cos(a) * off, cy + (i === 0 ? 0.1 : (P.r() - 0.3) * ry), Math.sin(a) * off, rx, ry, rx, Math.round(leafN(rx, ry, rx) * 0.7), leafS, 0.85 + 0.25 * P.r(), leaf, 0.6);
  }
};

const rockGen: Gen = (P, w, h, d) => {
  const n = Math.max(60, Math.round((2.2 * (w * d + w * h + d * h)) / (P.sp * P.sp)));
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0, q = 2;
    while (q > 1 || q < 1e-6) { x = P.r() * 2 - 1; y = P.r(); z = P.r() * 2 - 1; q = x * x + y * y + z * z; }
    const l = Math.sqrt(q); x /= l; y /= l; z /= l;
    const facet = 0.82 + 0.18 * Math.round(noise3(x * 2.2, y * 2.2, z * 2.2) * 3) / 3;
    let tx = -z, tz = x;
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    P.surfel(x * w / 2 * facet, y * h * facet, z * d / 2 * facet, tx, 0, tz, -x * y, 1 - y * y, -z * y, P.sp * 0.7, P.sp * 0.7, 0.7 + 0.4 * y * facet, y > 0.85 ? 0.3 : 0);
  }
};

const fireGen: Gen = (P, w, _h, _d, _o, mats) => {
  // a ring of stones, crossed logs, a living flame and its sparks (the composer gives it a sway)
  const R = Math.max(0.5, w / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    P.blob(Math.cos(a) * R, 0.08, Math.sin(a) * R, 0.13, 0.09, 0.13, 30, 0.04, 0.8, mats.stone, 0.8);
  }
  P.box(-R * 0.7, 0.02, -0.07, R * 0.7, 0.16, 0.07, () => ({ tone: 0.6, mat: mats.wood }), ["bottom"]);
  P.box(-0.07, 0.02, -R * 0.7, 0.07, 0.16, R * 0.7, () => ({ tone: 0.6, mat: mats.wood }), ["bottom"]);
  const flame = mats.gold;
  for (let i = 0; i < 7; i++) {
    const t = i / 7;
    const r = R * 0.55 * (1 - t * 0.85);
    P.blob((P.r() - 0.5) * 0.12, 0.25 + t * 1.1 * R, (P.r() - 0.5) * 0.12, r, r * 1.5, r, 90, 0.05, 1.9 - t * 0.4, flame, 0);
  }
  for (let i = 0; i < 70; i++) {
    const s = 0.015 + P.r() * 0.02;
    P.surfel((P.r() - 0.5) * R, 0.6 + P.r() * 2.4, (P.r() - 0.5) * R, 1, 0, 0, 0, 1, 0, s, s, 2, 0.8, 1, flame);
  }
};

const tentGen: Gen = (P, w, h, d, _o, mats) => {
  if (Math.abs(w - d) < 0.3 * w) {
    // a round tent: a cone of cloth with an opening toward +z and a gold finial
    const R = w / 2;
    P.revolve(0, 0, (t) => [R * Math.pow(1 - t, 1.1) + 0.02, t * h], 0, Math.PI * 2, Math.hypot(R, h), (t, ang) => {
      const door = Math.abs(ang - Math.PI / 2) < 0.32 && t < 0.42;
      if (door) return null;
      const seam = Math.abs(Math.sin(ang * 6)) < 0.08;
      return { tone: seam ? 1.15 : 0.92 + 0.1 * Math.sin(t * 30), edge: Math.abs(ang - Math.PI / 2) < 0.38 && t < 0.46 ? 0.8 : t > 0.95 ? 0.8 : 0 };
    });
    P.blob(0, h + 0.08, 0, 0.07, 0.1, 0.07, 30, 0.03, 1.5, mats.gold, 0);
    return;
  }
  // a ridge tent along the longer side
  const alongZ = d >= w;
  const span = alongZ ? w : d, len = alongZ ? d : w;
  for (const s of [-1, 1]) {
    if (alongZ) P.quad(s * span / 2, 0, -len / 2, -s * span / 2, h, 0, 0, 0, len, (a) => ({ tone: 0.9 + (a > 0.95 ? 0.3 : 0), edge: a > 0.96 ? 0.8 : 0 }));
    else P.quad(-len / 2, 0, s * span / 2, 0, h, -s * span / 2, len, 0, 0, (a) => ({ tone: 0.9, edge: a > 0.96 ? 0.8 : 0 }));
  }
  void mats;
};

const pyramidGen: Gen = (P, w, h, d, o, mats) => {
  // four faces in stepped courses rising to a gold capstone
  const apex: Vec = [0, h, 0];
  const corners: Vec[] = [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]];
  const course = Math.max(0.35, h / 26);
  for (let i = 0; i < 4; i++) {
    const p0 = corners[i], p1 = corners[(i + 1) % 4];
    const U: Vec = [p1[0] - p0[0], 0, p1[2] - p0[2]];
    const V: Vec = [apex[0] - p0[0], apex[1] - p0[1], apex[2] - p0[2]];
    P.quad(p0[0], p0[1], p0[2], U[0], U[1], U[2], V[0], V[1], V[2], (a, b) => {
      if (a > 1 - b + 0.002) return null;
      const y = b * h;
      const step = (y % course) / course < (o.detail >= 3 ? 0.14 : 0.05);
      const cap = b > 0.9;
      const ridge = Math.abs(a - (1 - b)) < 0.01 || a < 0.01;
      return { tone: step ? 0.6 : 0.9 + 0.12 * noise3(a * 20, y, i), edge: ridge ? 0.8 : cap ? 0.6 : 0, mat: cap ? mats.gold : undefined };
    });
  }
};

const obeliskGen: Gen = (P, w, h, _d, _o, mats) => {
  // a tapering square shaft with incised bands and a gold pyramidion
  const b0 = w / 2, b1 = w * 0.34, shaft = h * 0.9;
  const nv = Math.max(8, Math.round(shaft / P.sp)), nu = Math.max(3, Math.round(w / P.sp));
  for (let f = 0; f < 4; f++) {
    const ca = Math.cos((f * Math.PI) / 2), sa = Math.sin((f * Math.PI) / 2);
    for (let j = 0; j < nv; j++) {
      const t = (j + P.r()) / nv, y = t * shaft, b = b0 + (b1 - b0) * t;
      for (let i = 0; i < nu; i++) {
        const a = ((i + P.r()) / nu) * 2 - 1;
        const lx = a * b, lz = b;
        const glyph = Math.abs(a) < 0.55 && ((y * 3.1) % 1) < 0.18 && noise3(a * 9, y * 3, f) > 0.45;
        P.surfel(lx * ca + lz * sa, y, -lx * sa + lz * ca, ca, 0, -sa, 0, 1, 0, (2 * b / nu) * 0.6, (shaft / nv) * 0.6, glyph ? 0.55 : 0.95, Math.abs(a) > 0.92 ? 0.8 : 0);
      }
    }
  }
  const top = h - shaft;
  for (let f = 0; f < 4; f++) {
    const ca = Math.cos((f * Math.PI) / 2), sa = Math.sin((f * Math.PI) / 2);
    for (let i = 0; i < 80; i++) {
      const t = P.r(), a = (P.r() * 2 - 1) * (1 - t);
      const lx = a * b1, lz = b1 * (1 - t);
      P.surfel(lx * ca + lz * sa, shaft + t * top, -lx * sa + lz * ca, ca, 0, -sa, 0, 1, 0, 0.04, 0.04, 1.3, 0.6, 1, mats.gold);
    }
  }
};

const houseGen: Gen = (P, w, h, d, o, mats) => {
  const roofType = o.material === "glass" ? "glass" : o.material === "pearl" || o.material === "gold" ? "flat" : "pitched";
  const wallH = roofType === "pitched" ? h * 0.66 : h;
  const wallMat = roofType === "pitched" && o.material === "wood" ? mats.wood : roofType === "glass" ? mats.glass : roofType === "flat" ? mats.pearl : mats.stone;
  const hole = (u: number, v: number, L: number, front: boolean) => {
    // a door in the middle of the front, small windows elsewhere
    if (front && Math.abs(u - L / 2) < 0.45 && v < 2.0) return true;
    const bay = 2.2;
    const fu = (u % bay) / bay;
    return v > 1.1 && v < 1.9 && fu > 0.38 && fu < 0.62 && !(front && Math.abs(u - L / 2) < 0.9);
  };
  const face = (L: number, front: boolean) => (a: number, b: number) => {
    const u = a * L, v = b * wallH;
    if (roofType === "glass") {
      const mull = (u % 1.4) < 0.08 || (v % 1.3) < 0.08;
      return { tone: mull ? 1.25 : 0.85, edge: mull ? 0.7 : 0, mat: wallMat };
    }
    if (hole(u, v, L, front)) return null;
    const near = hole(u + 0.1, v, L, front) || hole(u - 0.1, v, L, front) || hole(u, v + 0.1, L, front) || hole(u, v - 0.1, L, front);
    return { tone: roofType === "flat" ? 0.92 + 0.08 * noise3(u, v, 1) : masonry(u, v), edge: near ? 0.85 : 0, mat: wallMat };
  };
  P.quad(-w / 2, 0, d / 2, w, 0, 0, 0, wallH, 0, face(w, true));
  P.quad(w / 2, 0, -d / 2, -w, 0, 0, 0, wallH, 0, face(w, false));
  P.quad(w / 2, 0, d / 2, 0, 0, -d, 0, wallH, 0, face(d, false));
  P.quad(-w / 2, 0, -d / 2, 0, 0, d, 0, wallH, 0, face(d, false));
  if (roofType !== "pitched") {
    P.quad(-w / 2, wallH, d / 2, w, 0, 0, 0, 0, -d, (a, b) => ({ tone: 0.95, edge: Math.min(a, 1 - a, b, 1 - b) < 0.04 ? 0.9 : 0, mat: wallMat }), 1.3);
    return;
  }
  const rise = h - wallH;
  const roofMat = o.material === "wood" ? mats.wood : mats.stone;
  for (const s of [-1, 1]) {
    P.quad(-w / 2 - 0.2, wallH, s * (d / 2 + 0.25), w + 0.4, 0, 0, 0, rise, -s * (d / 2 + 0.25), (a, b) => ({ tone: (Math.floor(b * 8) % 2 ? 0.8 : 0.98), edge: b < 0.05 || b > 0.96 ? 0.85 : 0, mat: roofMat }));
    P.quad(s * w / 2, wallH, d / 2, 0, 0, -d, 0, rise, 0, (a, b) => (b > 1 - Math.abs(a * 2 - 1) ? null : { tone: 0.85, edge: 0.1, mat: wallMat }));
  }
};

const statueGen: Gen = (P, w, h, d, o, mats) => {
  // a plinth and a figure upon it, in the statue's own material
  const plinth = Math.max(0.5, h * 0.22);
  P.box(-w / 2, 0, -w / 2, w / 2, plinth, w / 2, (a, b) => ({ tone: 0.9, edge: Math.min(a, 1 - a, b, 1 - b) < 0.05 ? 0.9 : 0 }), ["bottom"]);
  figureGen(P.lifted(plinth), w * 0.5, h - plinth, d, mats, mats[o.material]);
};


/* ================================================================== */
/*  THE ALPHABET OF VISUAL REALITY (2026-12-16)                       */
/*  Letters (12 shapes), their surfaces (10 patterns), materials and  */
/*  exact colours, arrangements, beings and the sky. The Mirror       */
/*  composes its own structures from these — forms nobody designed in */
/*  advance — and places them as often as it likes.                   */
/* ================================================================== */

const yawFrame = (x: number, y: number, z: number, yaw: number): Frame => ({ px: x, py: y, pz: z, cos: Math.cos(yaw), sin: Math.sin(yaw), qy: Math.sin(yaw / 2), qw: Math.cos(yaw / 2) });

/** every copy of an object: repeats along a step, or an arrangement (line, ring, grid, spiral, scatter); grounded ones follow the land */
function instancesOf(o: SceneObject, seed: number, terrainAt: (x: number, z: number) => number | null): { x: number; y: number; z: number; yaw: number }[] {
  const yaw = o.yawDeg * DEG;
  const [px, py, pz] = o.position;
  const out: { x: number; y: number; z: number; yaw: number }[] = [];
  if (o.repeat) {
    for (let i = 0; i < o.repeat.count; i++) out.push({ x: px + o.repeat.step[0] * i, y: py + o.repeat.step[1] * i, z: pz + o.repeat.step[2] * i, yaw });
    return out;
  }
  const a = o.arrange;
  if (!a) return [{ x: px, y: py, z: pz, yaw }];
  const r = rng((seed ^ hashStr(o.id)) >>> 0);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (lx: number, lz: number) => [px + lx * c + lz * s, pz - lx * s + lz * c] as const;
  for (let i = 0; i < a.count; i++) {
    let lx = 0, lz = 0, ly = 0, iy = yaw;
    switch (a.pattern) {
      case "line": lx = (i - (a.count - 1) / 2) * a.spacing; ly = a.rise * i; break;
      case "ring": {
        const ang = (i / a.count) * Math.PI * 2;
        lx = Math.cos(ang) * a.radius; lz = Math.sin(ang) * a.radius; ly = a.rise * i;
        iy = Math.atan2(-lx, -lz) + yaw; // each faces the centre
        break;
      }
      case "grid": {
        const cols = Math.ceil(Math.sqrt(a.count));
        lx = ((i % cols) - (cols - 1) / 2) * a.spacing; lz = (Math.floor(i / cols) - (Math.ceil(a.count / cols) - 1) / 2) * a.spacing; ly = a.rise * i;
        break;
      }
      case "spiral": {
        const t = a.count > 1 ? i / (a.count - 1) : 0;
        const ang = t * a.turns * Math.PI * 2;
        const rr = a.radius * (0.25 + 0.75 * t);
        lx = Math.cos(ang) * rr; lz = Math.sin(ang) * rr; ly = a.rise * i;
        iy = Math.atan2(-lx, -lz) + yaw;
        break;
      }
      case "scatter": {
        const ang = r() * Math.PI * 2, rr = a.radius * Math.sqrt(r());
        lx = Math.cos(ang) * rr; lz = Math.sin(ang) * rr; ly = a.rise * i; iy = yaw + r() * Math.PI * 2;
        break;
      }
    }
    const [x, z] = local(lx, lz);
    out.push({ x, y: py + ly, z, yaw: iy });
  }
  // things standing on the land stay on it (the arrangement's own rise is kept on top)
  const g0 = terrainAt(px, pz);
  if (g0 !== null && Math.abs(py - g0) < 0.6) for (const q of out) { const g = terrainAt(q.x, q.z); if (g !== null) q.y += g - g0; }
  return out;
}

/** an exact colour and light over a material */
function tinted(base: Mat, color?: string, glow = 0): Mat {
  if (!color && !glow) return base;
  const c = color ? hex(color) : base.base;
  return {
    base: color ? mix(c, base.base, 0.15) : base.base,
    alpha: Math.min(1, base.alpha + glow * 0.15),
    grain: base.grain,
    edgeGlow: color ? mix(c, [1, 0.97, 0.9], 0.45) : base.edgeGlow,
    emit: Math.max(base.emit ?? 0, glow * 0.85),
  };
}

const fract = (v: number) => v - Math.floor(v);

/** a surface pattern at (u, v) metres across a face */
function patternAt(p: Pattern, u: number, v: number, seed: number): { tone: number; edge: number } {
  switch (p) {
    case "courses": return { tone: masonry(Math.abs(u), Math.abs(v)), edge: 0 };
    case "facets": {
      const cu = Math.floor(u / 0.9), cv = Math.floor(v / 0.9);
      const line = fract(u / 0.9) < 0.05 || fract(v / 0.9) < 0.05;
      return { tone: 0.72 + 0.55 * noise3(cu * 1.7 + seed, cv * 2.3, 0.5), edge: line ? 0.7 : 0 };
    }
    case "grid": { const line = fract(u / 1.2) < 0.05 || fract(v / 1.2) < 0.05; return { tone: line ? 1.3 : 0.86, edge: line ? 0.85 : 0 }; }
    case "flutes": return { tone: 0.85 + 0.2 * Math.cos(u * 9), edge: Math.cos(u * 9) > 0.93 ? 0.5 : 0 };
    case "veins": { const n = Math.abs(fbm3(u * 0.8 + seed, v * 0.8, 1.3) - 0.5); return { tone: n < 0.03 ? 1.7 : 0.84, edge: n < 0.03 ? 0.9 : 0 }; }
    case "scales": {
      const row = Math.floor(v / 0.35), fu = fract(u / 0.35 + (row % 2) * 0.5), fv = fract(v / 0.35);
      const dd = Math.hypot(fu - 0.5, fv);
      return { tone: 0.78 + 0.32 * (1 - Math.min(1, dd)), edge: Math.abs(dd - 0.5) < 0.06 ? 0.7 : 0 };
    }
    case "bands": { const b = Math.floor(v / 0.6) % 2; return { tone: b ? 1.12 : 0.82, edge: fract(v / 0.6) < 0.06 ? 0.6 : 0 }; }
    case "glyphs": {
      const inBand = fract(v / 1.4) > 0.3 && fract(v / 1.4) < 0.75;
      const g = inBand && noise3(Math.floor(u / 0.2) + seed, Math.floor(v / 0.2), 2) > 0.6;
      return { tone: g ? 0.45 : 0.95, edge: g ? 0.35 : 0 };
    }
    case "dots": { const dot = Math.hypot(fract(u / 0.7) - 0.5, fract(v / 0.7) - 0.5) < 0.1; return { tone: dot ? 1.9 : 0.88, edge: dot ? 0.9 : 0 }; }
    default: return { tone: 0.92 + 0.12 * noise3(u * 0.7 + seed, v * 0.7, 0.4), edge: 0 };
  }
}

type V3 = [number, number, number];
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** a flat triangle of surfels, its edges bright */
function tri(P: Painter, A: V3, B: V3, C: V3, tone: number, edgeK = 0.8, mat?: Mat) {
  const ab = sub3(B, A), ac = sub3(C, A);
  const nr = cross3(ab, ac);
  const area = Math.hypot(...nr) / 2;
  if (area < 1e-5) return;
  const n = Math.max(3, Math.round(area / (P.sp * P.sp)));
  const nl = Math.hypot(...nr);
  const nn: V3 = [nr[0] / nl, nr[1] / nl, nr[2] / nl];
  const ul = Math.hypot(...ab);
  const u: V3 = [ab[0] / ul, ab[1] / ul, ab[2] / ul];
  const v = cross3(nn, u);
  const sz = Math.sqrt(area / n) * 0.78;
  for (let i = 0; i < n; i++) {
    let r1 = P.r(), r2 = P.r();
    if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
    const e = Math.min(r1, r2, 1 - r1 - r2) < 0.035 ? edgeK : 0;
    P.surfel(A[0] + ab[0] * r1 + ac[0] * r2, A[1] + ab[1] * r1 + ac[1] * r2, A[2] + ab[2] * r1 + ac[2] * r2, u[0], u[1], u[2], v[0], v[1], v[2], sz, sz, tone, e, 1, mat);
  }
}

/* ---- the twelve letters: each drawn in its own frame, base centred at the origin, rising along +y ---- */

type ShapeGen = (P: Painter, w: number, h: number, d: number, pt: Part, seed: number) => void;

const shapeBlock: ShapeGen = (P, w, h, d, pt, seed) => {
  if (pt.openings?.length) { extrudeFaces(P, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], d, pt.openings, pt, seed); return; }
  P.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, (a, b, lu, lv) => patternAt(pt.pattern, a * lu, b * lv, seed));
};

/** round (sides 0) or faceted (3–12), tapering (0 a point, 1 straight, 2 flaring) */
const shapeColumn: ShapeGen = (P, w, h, d, pt, seed) => {
  const n = pt.sides >= 3 ? pt.sides : 0;
  const seg = n ? (2 * Math.PI) / n : 1;
  const rw = w / 2, rd = d / 2, tp = pt.taper;
  const radAt = (ang: number) => (n ? Math.cos(Math.PI / n) / Math.cos((((ang % seg) + seg) % seg) - Math.PI / n) : 1);
  const cornerAt = (ang: number) => (n ? Math.abs((((ang % seg) + seg) % seg) - Math.PI / n) > (Math.PI / n) * 0.86 : false);
  const sp = P.sp;
  const nt = Math.max(2, Math.round(h / sp));
  for (let i = 0; i < nt; i++) {
    const t = (i + P.r()) / nt;
    const k = Math.max(0.001, 1 + (tp - 1) * t);
    const circ = Math.PI * (rw + rd) * k;
    const na = Math.max(n ? n * 2 : 6, Math.round(circ / sp));
    for (let j = 0; j < na; j++) {
      const ang = ((j + P.r()) / na) * Math.PI * 2;
      const rr = radAt(ang);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const res = patternAt(pt.pattern, (ang / (2 * Math.PI)) * circ, t * h, seed);
      const s = Math.max(0.012, Math.min(sp, circ / na)) * 0.62;
      P.surfel(ca * rw * k * rr, t * h, sa * rd * k * rr, -sa, 0, ca, ca * rw * (tp - 1) * rr, h, sa * rd * (tp - 1) * rr, s, (h / nt) * 0.62, res.tone, Math.max(res.edge, cornerAt(ang) ? 0.8 : 0, t > 0.97 ? 0.6 : 0));
    }
  }
  if (tp > 0.05) {
    const R = Math.max(rw, rd) * tp;
    const nc = Math.max(4, Math.round((Math.PI * R * R) / (sp * sp)));
    for (let i = 0; i < nc; i++) {
      const a = P.r() * Math.PI * 2, r = Math.sqrt(P.r()), rr = radAt(a);
      P.surfel(Math.cos(a) * rw * tp * r * rr, h, Math.sin(a) * rd * tp * r * rr, 1, 0, 0, 0, 0, -1, sp * 0.6, sp * 0.6, 1.05, r > 0.92 ? 0.7 : 0);
    }
  }
};

/** an ellipsoid resting on its base (taper below 1 cuts it to a dome: 0.5 a hemisphere) */
const shapeSphere: ShapeGen = (P, w, h, d, pt, seed) => {
  const rx = w / 2, ry = h / 2, rz = d / 2;
  const cut = Math.min(1, pt.taper); // the part of the sphere kept, from the top
  const area = 4 * Math.PI * ((rx * ry + rx * rz + ry * rz) / 3) * cut;
  const n = Math.max(30, Math.round(area / (P.sp * P.sp)));
  for (let i = 0; i < n; i++) {
    const zz = 1 - 2 * cut * P.r(), a = P.r() * Math.PI * 2, rr = Math.sqrt(Math.max(0, 1 - zz * zz));
    const nx = rr * Math.cos(a), ny = zz, nz = rr * Math.sin(a);
    let t: V3 = [-nz, 0, nx];
    if (Math.abs(ny) > 0.97) t = [1, 0, 0];
    const tl = Math.hypot(...t); t = [t[0] / tl, t[1] / tl, t[2] / tl];
    const b = cross3([nx, ny, nz], t);
    const res = patternAt(pt.pattern, a * (rx + rz) * 0.5, (zz + 1) * ry, seed);
    // a dome sits on its cut (a whole sphere on its lowest point)
    P.surfel(nx * rx, (ny - (1 - 2 * cut)) * ry, nz * rz, t[0], t[1], t[2], b[0], b[1], b[2], P.sp * 0.64, P.sp * 0.64, res.tone, Math.max(res.edge, Math.abs(zz - (1 - 2 * cut)) < 0.03 && cut < 1 ? 0.8 : 0));
  }
};

/** a faceted bipyramid (sides 3–12, 6 if unset); the girdle a third of the way up */
const shapeCrystal: ShapeGen = (P, w, h, d, pt, seed) => {
  const n = pt.sides >= 3 ? pt.sides : 6;
  const gy = h * 0.32;
  const bottom: V3 = [0, 0, 0], top: V3 = [0, h, 0];
  const jit = rng(seed);
  const ring: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (jit() - 0.5) * 0.15;
    ring.push([Math.cos(a) * (w / 2) * (0.9 + jit() * 0.2), gy + (jit() - 0.5) * h * 0.06, Math.sin(a) * (d / 2) * (0.9 + jit() * 0.2)]);
  }
  for (let i = 0; i < n; i++) {
    const A = ring[i], B = ring[(i + 1) % n];
    const tone = 0.8 + 0.45 * noise3(i * 1.7 + seed, 0.3, 0.7);
    tri(P, A, B, top, tone * 1.1, 0.95);
    tri(P, B, A, bottom, tone * 0.85, 0.85);
  }
};

/** a torus lying flat: outer size w × d, tube thickness h */
const shapeRing: ShapeGen = (P, w, h, d, pt, seed) => {
  const tube = Math.max(0.02, h / 2);
  const rx = Math.max(tube, w / 2 - tube), rz = Math.max(tube, d / 2 - tube);
  const na = Math.max(12, Math.round((Math.PI * (rx + rz)) / P.sp));
  const nb = Math.max(5, Math.round((2 * Math.PI * tube) / P.sp));
  for (let i = 0; i < na; i++) {
    const a = ((i + P.r()) / na) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j < nb; j++) {
      const b = ((j + P.r()) / nb) * Math.PI * 2;
      const cb = Math.cos(b), sb = Math.sin(b);
      const res = patternAt(pt.pattern, a * (rx + rz) * 0.5, b * tube, seed);
      P.surfel(ca * (rx + tube * cb), tube + tube * sb, sa * (rz + tube * cb), -sa, 0, ca, -ca * sb, cb, -sa * sb, (Math.PI * (rx + rz)) / na * 0.62, (2 * Math.PI * tube) / nb * 0.62, res.tone, Math.max(res.edge, sb > 0.85 ? 0.6 : 0));
    }
  }
};

/** an arch: span w, rise h, depth d; a band of stone around an elliptic opening */
const shapeArch: ShapeGen = (P, w, h, d, pt, seed) => {
  const th = Math.max(0.12, Math.min(w, h) * 0.13);
  const a0 = w / 2, b0 = h;
  const L = Math.PI * (a0 + b0) * 0.5;
  const na = Math.max(10, Math.round(L / P.sp));
  const nz = Math.max(2, Math.round(d / P.sp));
  for (let i = 0; i < na; i++) {
    const ang = ((i + P.r()) / na) * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (const k of [0, 1]) {
      const a = a0 - k * th, b = b0 - k * th;
      for (let j = 0; j < nz; j++) {
        const z = -d / 2 + ((j + P.r()) / nz) * d;
        const res = patternAt(pt.pattern, ang * a, z, seed);
        P.surfel(ca * a, sa * b, z, -sa * a, ca * b, 0, 0, 0, 1, (L / na) * 0.62, (d / nz) * 0.62, res.tone * (k ? 0.85 : 1), res.edge);
      }
    }
    // the two faces of the band
    for (const z of [-d / 2, d / 2]) {
      for (let q = 0; q < Math.max(1, Math.round(th / P.sp)); q++) {
        const f = (q + P.r()) / Math.max(1, Math.round(th / P.sp));
        P.surfel(ca * (a0 - f * th), sa * (b0 - f * th), z, -sa, ca, 0, ca, sa, 0, (L / na) * 0.62, P.sp * 0.62, 1, f < 0.12 || f > 0.88 ? 0.85 : 0);
      }
    }
  }
};

/** a thin curved shell (a vault, a sail, a wing): half an ellipse across w, rising h, running d */
const shapeShell: ShapeGen = (P, w, h, d, pt, seed) => {
  const L = Math.PI * (w / 2 + h) * 0.5;
  const na = Math.max(8, Math.round(L / P.sp)), nz = Math.max(2, Math.round(d / P.sp));
  for (let i = 0; i < na; i++) {
    const ang = ((i + P.r()) / na) * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let j = 0; j < nz; j++) {
      const z = -d / 2 + ((j + P.r()) / nz) * d;
      const res = patternAt(pt.pattern, ang * w * 0.5, z, seed);
      const rim = i === 0 || i === na - 1 || j === 0 || j === nz - 1;
      P.surfel(ca * (w / 2), sa * h, z, -sa * (w / 2), ca * h, 0, 0, 0, 1, (L / na) * 0.62, (d / nz) * 0.62, res.tone, Math.max(res.edge, rim ? 0.75 : 0), 0.9);
    }
  }
};

/** a helical ribbon climbing h around an ellipse w × d (taper sets the turns: 1 → 2.5 turns) */
const shapeSpiral: ShapeGen = (P, w, h, d, pt, seed) => {
  const turns = 1 + 1.5 * Math.min(2, pt.taper);
  const band = Math.max(0.12, h * 0.05);
  const L = turns * Math.PI * (w + d) * 0.5 + h;
  const n = Math.max(20, Math.round(L / P.sp));
  const nb = Math.max(2, Math.round(band / P.sp));
  for (let i = 0; i < n; i++) {
    const t = (i + P.r()) / n;
    const a = t * turns * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j < nb; j++) {
      const f = (j + P.r()) / nb;
      const res = patternAt(pt.pattern, t * L, f * band, seed);
      P.surfel(ca * w / 2, t * h + (f - 0.5) * band, sa * d / 2, -sa, 0, ca, 0, 1, 0, (L / n) * 0.62, (band / nb) * 0.62, res.tone, Math.max(res.edge, f < 0.15 || f > 0.85 ? 0.85 : 0));
    }
  }
};

/** a flat panel w × d (a floor, a platform, a wall when turned); h is its thickness */
const shapePlane: ShapeGen = (P, w, h, d, pt, seed) => {
  const th = Math.min(h, 0.6);
  if (th > 0.08) P.box(-w / 2, -th, -d / 2, w / 2, 0, d / 2, (a, b, lu, lv) => patternAt(pt.pattern, a * lu, b * lv, seed), ["bottom"]);
  else P.quad(-w / 2, 0, d / 2, w, 0, 0, 0, 0, -d, (a, b) => patternAt(pt.pattern, a * w, b * d, seed));
};

/** an irregular sharp wedge (seeded), base w × d, point at h */
const shapeShard: ShapeGen = (P, w, h, d, _pt, seed) => {
  const r = rng(seed);
  const base: V3[] = [[-w / 2 * (0.6 + r() * 0.4), 0, -d / 2 * (0.6 + r() * 0.4)], [w / 2 * (0.6 + r() * 0.4), 0, -d / 2 * (0.3 + r() * 0.5)], [(r() - 0.5) * w * 0.4, 0, d / 2 * (0.6 + r() * 0.4)]];
  const apex: V3 = [(r() - 0.5) * w * 0.4, h, (r() - 0.5) * d * 0.4];
  for (let i = 0; i < 3; i++) tri(P, base[i], base[(i + 1) % 3], apex, 0.8 + 0.4 * r(), 0.9);
  tri(P, base[0], base[2], base[1], 0.6, 0.5);
};

/** a soft volume of light or mist (w × h × d), dense at the heart */
const shapeCloud: ShapeGen = (P, w, h, d, pt) => {
  const vol = (Math.PI / 6) * w * h * d;
  const n = Math.min(4000, Math.max(40, Math.round(vol / Math.pow(P.sp * 1.8, 3))));
  const s = Math.max(P.sp * 1.4, Math.cbrt(vol / n) * 0.9);
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0, q = 2;
    while (q > 1) { x = P.r() * 2 - 1; y = P.r() * 2 - 1; z = P.r() * 2 - 1; q = x * x + y * y + z * z; }
    // mist is mostly air: faint at its edges, a little denser at its heart
    P.surfel(x * w / 2, h / 2 + y * h / 2, z * d / 2, 1, 0, 0, 0, 1, 0, s, s, 1 - q * 0.3, 0, 0.08 + 0.22 * (1 - q));
  }
};

/** a strand of light or living matter rising h, bending d sideways, w thick at the root */
const shapeStrand: ShapeGen = (P, w, h, d, pt, seed) => {
  const L = Math.hypot(h, d) * 1.1;
  const n = Math.max(8, Math.round(L / Math.min(P.sp, 0.08)));
  for (let i = 0; i < n; i++) {
    const t = (i + P.r()) / n;
    const x = d * t * t, y = h * t, z = 0.15 * d * Math.sin(t * Math.PI * 2 + seed);
    const r = (w / 2) * (1 - 0.7 * t);
    const tx = 2 * d * t, ty = h;
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * Math.PI * 2 + P.r();
      const res = patternAt(pt.pattern, a * r, t * L, seed);
      P.surfel(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a + Math.PI / 2), 0, Math.sin(a + Math.PI / 2), tx, ty, 0, Math.max(0.012, r * 0.9), (L / n) * 0.65, res.tone, t > 0.9 ? 0.9 : res.edge);
    }
  }
};


/* ---- the richer letters (Living Reality V4): profiles turned, swept and extruded; true openings ---- */

const inPoly = (x: number, y: number, poly: [number, number][]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
};

/** is (x, y) inside an opening (a rectangle, its top a half circle when arched)? */
const inOpening = (x: number, y: number, ops: Opening[]) => {
  for (const o of ops) {
    const r = o.w / 2;
    if (x < o.x - r || x > o.x + r || y < o.y) continue;
    const spring = o.arch ? o.y + o.h - r : o.y + o.h;
    if (y <= spring) return true;
    if (o.arch && Math.hypot(x - o.x, y - spring) <= r) return true;
  }
  return false;
};

/** how far (x, y) lies from the nearest opening's edge (for frames and bright reveals) */
const openingDist = (x: number, y: number, ops: Opening[]) => {
  let m = Infinity;
  for (const o of ops) {
    const r = o.w / 2, spring = o.arch ? o.y + o.h - r : o.y + o.h;
    let dd: number;
    if (o.arch && y > spring) dd = Math.abs(Math.hypot(x - o.x, y - spring) - r);
    else {
      const dx = Math.max(o.x - r - x, x - (o.x + r), 0), dy = Math.max(o.y - y, y - spring, 0);
      const inside = dx === 0 && dy === 0;
      dd = inside ? Math.min(x - (o.x - r), o.x + r - x, y - o.y, o.arch ? Infinity : spring - y) : Math.hypot(dx, dy);
    }
    m = Math.min(m, dd);
  }
  return m;
};

/** an outline (x, y) given depth d along z, with true openings: both faces, the outline's sides, and the reveals of every opening */
function extrudeFaces(P: Painter, poly: [number, number][], d: number, ops: Opening[], pt: Part, seed: number) {
  const sp = P.sp;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const nx = Math.max(2, Math.round((x1 - x0) / sp)), ny = Math.max(2, Math.round((y1 - y0) / sp));
  const cw = (x1 - x0) / nx, ch = (y1 - y0) / ny;
  const outlineDist = (x: number, y: number) => {
    let m = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
      const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2));
      m = Math.min(m, Math.hypot(x - ax - ex * t, y - ay - ey * t));
    }
    return m;
  };
  // the two faces (with a raised frame around each opening: the moulding that makes a doorway read)
  for (const side of [1, -1]) {
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const x = x0 + (i + P.r()) * cw, y = y0 + (j + P.r()) * ch;
        if (!inPoly(x, y, poly) || inOpening(x, y, ops)) continue;
        const od = ops.length ? openingDist(x, y, ops) : Infinity;
        const frame = od < 0.16;
        const res = frame ? { tone: 1.12, edge: od < 0.04 ? 0.9 : 0.45 } : patternAt(pt.pattern, x, y, seed);
        const edge = Math.max(res.edge, outlineDist(x, y) < 0.07 ? 0.75 : 0);
        P.surfel(x, y, side * (d / 2 + (frame ? 0.035 : 0)), side, 0, 0, 0, 1, 0, cw * 0.62, ch * 0.62, res.tone, edge);
      }
    }
  }
  // the outline's own sides
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    P.quad(ax, ay, -d / 2, bx - ax, by - ay, 0, 0, 0, d, () => ({ tone: 0.82 }), 1.1);
  }
  // the reveals: the opening's own depth, darker inside, bright where it meets the face
  for (const o of ops) {
    const r = o.w / 2, spring = o.arch ? o.y + o.h - r : o.y + o.h;
    const reveal = (_a: number, b: number) => ({ tone: 0.55 + 0.15 * (1 - Math.abs(b - 0.5) * 2), edge: b < 0.06 || b > 0.94 ? 0.85 : 0 });
    for (const sx of [-1, 1]) P.quad(o.x + sx * r, o.y, -d / 2, 0, spring - o.y, 0, 0, 0, d, reveal);
    if (o.y > 0.05) P.quad(o.x - r, o.y, -d / 2, o.w, 0, 0, 0, 0, d, reveal);
    if (o.arch) {
      const na = Math.max(6, Math.round((Math.PI * r) / sp)), nz = Math.max(2, Math.round(d / sp));
      for (let k = 0; k < na; k++) {
        const ang = ((k + P.r()) / na) * Math.PI;
        for (let q = 0; q < nz; q++) {
          const z = -d / 2 + ((q + P.r()) / nz) * d;
          P.surfel(o.x + Math.cos(ang) * r, spring + Math.sin(ang) * r, z, -Math.sin(ang), Math.cos(ang), 0, 0, 0, 1, ((Math.PI * r) / na) * 0.62, (d / nz) * 0.62, 0.6, q === 0 || q === nz - 1 ? 0.85 : 0);
        }
      }
    } else P.quad(o.x - r, spring, -d / 2, o.w, 0, 0, 0, 0, d, reveal);
  }
}

/** a profile turned about the vertical axis: [radius, height] pairs (balusters, lanterns, vases, domes, moulded columns) */
const shapeLathe: ShapeGen = (P, w, h, d, pt, seed) => {
  const prof = pt.profile && pt.profile.length >= 2 ? pt.profile : ([[w / 2, 0], [w / 2, h]] as [number, number][]);
  const seg: number[] = [];
  let L = 0;
  for (let i = 1; i < prof.length; i++) { const l = Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); seg.push(l); L += l; }
  if (L < 1e-4) return;
  const sp = P.sp;
  const n = Math.max(4, Math.round(L / sp));
  // the corners of the profile are where mouldings read: they carry a bright edge
  const corner = prof.map((_, i) => {
    if (i === 0 || i === prof.length - 1) return true;
    const a = Math.atan2(prof[i][1] - prof[i - 1][1], prof[i][0] - prof[i - 1][0]), b = Math.atan2(prof[i + 1][1] - prof[i][1], prof[i + 1][0] - prof[i][0]);
    return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) > 0.45;
  });
  const ex = w > 0 && d > 0 ? d / w : 1; // an oval lathe when depth differs from width
  for (let k = 0; k < n; k++) {
    let s = ((k + P.r()) / n) * L, i = 0;
    while (i < seg.length - 1 && s > seg[i]) { s -= seg[i]; i++; }
    const t = seg[i] ? Math.min(1, s / seg[i]) : 0;
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    const r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t;
    const dr = r1 - r0, dy = y1 - y0;
    const nearCorner = (t < 0.08 && corner[i]) || (t > 0.92 && corner[i + 1]);
    const circ = 2 * Math.PI * Math.max(r, 0.005);
    const na = Math.max(6, Math.round(circ / sp));
    for (let j = 0; j < na; j++) {
      const ang = ((j + P.r()) / na) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const res = patternAt(pt.pattern, ang * r, y, seed);
      P.surfel(ca * r, y, sa * r * ex, -sa, 0, ca, ca * dr, dy, sa * dr * ex, Math.max(0.01, (circ / na) * 0.62), (L / n) * 0.62, res.tone, Math.max(res.edge, nearCorner ? 0.7 : 0));
    }
  }
};

/** a cross-section carried along a smooth path (parallel-transport frames): branches, awnings, rails, aqueducts, arching vines */
const shapeSweep: ShapeGen = (P, w, h, d, pt, seed) => {
  const path = pt.path && pt.path.length >= 2 ? pt.path : ([[0, 0, 0], [0, h, 0]] as Vec[]);
  const prof = pt.profile && pt.profile.length >= 3 ? pt.profile : (Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * w / 2, Math.sin((i / 8) * Math.PI * 2) * Math.max(0.01, d) / 2]) as [number, number][]);
  const sp = P.sp;
  // Catmull–Rom through the path, densified by length
  const pts: Vec[] = [];
  const at = (i: number) => path[Math.max(0, Math.min(path.length - 1, i))];
  for (let i = 0; i < path.length - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const span = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
    const m = Math.max(2, Math.round(span / sp));
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t;
      const c = (a: number, b: number, cc: number, dd: number) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - dd) * t2 + (-a + 3 * b - 3 * cc + dd) * t3);
      pts.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1]), c(p0[2], p1[2], p2[2], p3[2])]);
    }
  }
  pts.push(path[path.length - 1]);
  // tangents and parallel-transport frames
  const T: V3[] = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const v: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  });
  let N: V3 = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  N = norm([N[0] - dot(N, T[0]) * T[0][0], N[1] - dot(N, T[0]) * T[0][1], N[2] - dot(N, T[0]) * T[0][2]]);
  // the cross-section's perimeter
  const per: number[] = [];
  let Lp = 0;
  for (let i = 0; i < prof.length; i++) { const a = prof[i], b = prof[(i + 1) % prof.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); per.push(l); Lp += l; }
  const m = Math.max(6, Math.round(Lp / sp));
  const total = pts.length;
  for (let i = 0; i < total; i++) {
    if (i > 0) { const t = T[i]; N = norm([N[0] - dot(N, t) * t[0], N[1] - dot(N, t) * t[1], N[2] - dot(N, t) * t[2]]); }
    const t = T[i], B = cross3(t, N);
    const k = 1 + (pt.taper - 1) * (i / Math.max(1, total - 1));
    const stepLen = i < total - 1 ? Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]) : sp;
    for (let j = 0; j < m; j++) {
      let s = ((j + P.r()) / m) * Lp, q = 0;
      while (q < per.length - 1 && s > per[q]) { s -= per[q]; q++; }
      const a = prof[q], b = prof[(q + 1) % prof.length];
      const f = per[q] ? Math.min(1, s / per[q]) : 0;
      const px = (a[0] + (b[0] - a[0]) * f) * k, py = (a[1] + (b[1] - a[1]) * f) * k;
      const ex = b[0] - a[0], ey = b[1] - a[1];
      const e: V3 = [ex * N[0] + ey * B[0], ex * N[1] + ey * B[1], ex * N[2] + ey * B[2]];
      const c = pts[i];
      const res = patternAt(pt.pattern, (j / m) * Lp, i * sp, seed);
      P.surfel(c[0] + px * N[0] + py * B[0], c[1] + px * N[1] + py * B[1], c[2] + px * N[2] + py * B[2], t[0], t[1], t[2], e[0], e[1], e[2], Math.max(0.01, stepLen * 0.62), Math.max(0.01, (Lp / m) * k * 0.62), res.tone, Math.max(res.edge, f < 0.06 || f > 0.94 ? 0.5 : 0));
    }
  }
};

/** any outline given depth (a facade, a gable, a cut-out ornament), with true openings */
const shapeExtrude: ShapeGen = (P, w, h, d, pt, seed) => {
  const poly = pt.profile && pt.profile.length >= 3 ? pt.profile : ([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]] as [number, number][]);
  extrudeFaces(P, poly, d, pt.openings ?? [], pt, seed);
};

/** a part's own data scaled with its form (profiles, paths and openings are in metres) */
function scaledPart(pt: Part, scale: Vec): Part {
  if (scale[0] === 1 && scale[1] === 1 && scale[2] === 1) return pt;
  const [sx, sy, sz] = scale;
  return {
    ...pt,
    ...(pt.profile ? { profile: pt.profile.map(([a, b]) => (pt.shape === "lathe" ? [a * (sx + sz) / 2, b * sy] : [a * sx, b * sy]) as [number, number]) } : {}),
    ...(pt.path ? { path: pt.path.map(([x, y, z]) => [x * sx, y * sy, z * sz] as Vec) } : {}),
    ...(pt.openings ? { openings: pt.openings.map((o) => ({ ...o, x: o.x * sx, y: o.y * sy, w: o.w * sx, h: o.h * sy })) } : {}),
  };
}

const SHAPE_GENS: Record<Part["shape"], ShapeGen> = {
  block: shapeBlock, column: shapeColumn, sphere: shapeSphere, crystal: shapeCrystal, ring: shapeRing, arch: shapeArch,
  shell: shapeShell, spiral: shapeSpiral, plane: shapePlane, shard: shapeShard, cloud: shapeCloud, strand: shapeStrand,
  lathe: shapeLathe, sweep: shapeSweep, extrude: shapeExtrude,
};

/** the surface a letter offers the budget (metres², scaled) */
function shapeArea(p: Part, scale: Vec): number {
  const w = p.size[0] * scale[0], h = p.size[1] * scale[1], d = p.size[2] * scale[2];
  switch (p.shape) {
    case "block": return 2 * (w * h + w * d + h * d);
    case "column": return (Math.PI * (w + d) / 2) * h * (1 + p.taper) / 2 + (Math.PI * w * d / 4) * p.taper * p.taper;
    case "sphere": return 4 * Math.PI * ((w * h + w * d + h * d) / 12) * Math.min(1, p.taper);
    case "crystal": return (w + d) * h * 0.9;
    case "ring": return Math.PI * (w + d) / 2 * Math.PI * h;
    case "arch": return Math.PI * (w / 2 + h) * (d + 0.3);
    case "shell": return Math.PI * (w / 2 + h) * 0.5 * d;
    case "spiral": return (1 + 1.5 * Math.min(2, p.taper)) * Math.PI * (w + d) * 0.5 * Math.max(0.12, h * 0.05) + h * 0.1;
    case "plane": return w * d * (h > 0.08 ? 1.3 : 1);
    case "shard": return w * d + (w + d) * h;
    case "cloud": return Math.min(4000, (Math.PI / 6) * w * h * d) * 0.05;
    case "strand": return Math.PI * w * Math.hypot(h, d) * 0.5 + 0.5;
    case "lathe": {
      const pr = p.profile ?? [[w / 2, 0], [w / 2, h]];
      let A = 0;
      for (let i = 1; i < pr.length; i++) A += Math.PI * (pr[i][0] + pr[i - 1][0]) * Math.hypot(pr[i][0] - pr[i - 1][0], pr[i][1] - pr[i - 1][1]);
      return A * scale[0] * scale[1];
    }
    case "sweep": {
      const pa = p.path ?? [[0, 0, 0], [0, h, 0]];
      let L = 0;
      for (let i = 1; i < pa.length; i++) L += Math.hypot(pa[i][0] - pa[i - 1][0], pa[i][1] - pa[i - 1][1], pa[i][2] - pa[i - 1][2]);
      const pr = p.profile;
      let per = Math.PI * w;
      if (pr) { per = 0; for (let i = 0; i < pr.length; i++) per += Math.hypot(pr[(i + 1) % pr.length][0] - pr[i][0], pr[(i + 1) % pr.length][1] - pr[i][1]); }
      return L * per * scale[0] * (1 + p.taper) / 2;
    }
    case "extrude": {
      const pr = p.profile ?? [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
      let A = 0, per = 0;
      for (let i = 0; i < pr.length; i++) { const a = pr[i], b = pr[(i + 1) % pr.length]; A += a[0] * b[1] - b[0] * a[1]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
      return (Math.abs(A) + per * d) * scale[0] * scale[1];
    }
  }
}

/** the frame of a part inside a placed form (the form's yaw, then the part's own yaw · pitch · roll) */
function partFrame(inst: Frame, pt: Part, scale: Vec): { frame: Frame; size: Vec } {
  const at: Vec = [pt.at[0] * scale[0], pt.at[1] * scale[1], pt.at[2] * scale[2]];
  const size: Vec = [pt.size[0] * scale[0], pt.size[1] * scale[1], pt.size[2] * scale[2]];
  const yawM = [inst.cos, 0, inst.sin, 0, 1, 0, -inst.sin, 0, inst.cos];
  const r = rotationOf(pt.rot[0] * DEG, pt.rot[1] * DEG, pt.rot[2] * DEG);
  const M = mulM(yawM, r.m);
  const q = quatFromBasis(M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]);
  const ql = Math.hypot(...q) || 1;
  return {
    frame: { px: inst.px + at[0] * inst.cos + at[2] * inst.sin, py: inst.py + at[1], pz: inst.pz - at[0] * inst.sin + at[2] * inst.cos, cos: 1, sin: 0, qy: 0, qw: 1, m: M, q: [q[0] / ql, q[1] / ql, q[2] / ql, q[3] / ql] },
    size,
  };
}

/** a form the Mirror designed, drawn part by part */
function drawForm(P: Painter, form: Form, scale: Vec, mats: Record<Material, Mat>, seed: number) {
  const inst = P.frameOf;
  for (const [j, pt] of form.parts.entries()) {
    const { frame, size } = partFrame(inst, pt, scale);
    const [w, h, d] = size;
    const mat = tinted(mats[pt.material], pt.color, pt.glow);
    // small letters are drawn finer, so a thin spire or a fine ring never dissolves
    const fine = pt.shape === "cloud" || pt.shape === "plane" || pt.shape === "extrude" || pt.openings?.length ? P.sp : Math.min(P.sp, Math.max(0.025, Math.min(w, h, d) * 0.45));
    SHAPE_GENS[pt.shape](P.inFrame(frame, mat, fine), w, h, d, scaledPart(pt, scale), (seed + j * 977) >>> 0);
  }
}

/** a form's height (for its hotspot) */
function formHeight(f: Form | undefined, scale: Vec): number {
  if (!f) return 2;
  return Math.max(1, ...f.parts.map((p) => (p.at[1] + p.size[1]) * scale[1]));
}

/** what of a form can be walked on (level panels and broad block tops) and what blocks the way (upright solids near the ground) */
function formSolids(pt: Part, scale: Vec, inst: Frame, instYaw: number, walkable: Walkable[], colliders: Collider[]) {
  const { frame, size } = partFrame(inst, pt, scale);
  const [w, h, d] = size;
  const level = Math.abs(pt.rot[1]) < 8 && Math.abs(pt.rot[2]) < 8;
  const yaw = instYaw + pt.rot[0] * DEG;
  if (level && (pt.shape === "plane" || pt.shape === "block") && w >= 1 && d >= 1) {
    const top = frame.py + (pt.shape === "block" ? h : 0);
    walkable.push({ cx: frame.px, cz: frame.pz, hw: w / 2, hd: d / 2, yaw, top: () => top });
  }
  const upright = Math.abs(pt.rot[1]) < 25 && Math.abs(pt.rot[2]) < 25;
  if (!upright || pt.shape === "plane" || pt.shape === "cloud" || pt.shape === "strand" || pt.shape === "ring" || pt.shape === "arch" || pt.shape === "shell" || pt.shape === "spiral") return;
  if (pt.shape === "block" || pt.shape === "extrude") {
    // a wall with doorways: solid between the doors, open through them (no invisible wall across an open door)
    let lo = -w / 2, hi = w / 2, top = h;
    if (pt.shape === "extrude" && pt.profile) {
      const sp = scaledPart(pt, scale).profile!;
      lo = Math.min(...sp.map((q) => q[0])); hi = Math.max(...sp.map((q) => q[0])); top = Math.max(...sp.map((q) => q[1]));
    }
    const doors = (scaledPart(pt, scale).openings ?? []).filter((o) => o.y < 0.35 && o.h >= 1.8).map((o) => [o.x - o.w / 2, o.x + o.w / 2] as const).sort((a, b) => a[0] - b[0]);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    let x = lo;
    for (const [a, b] of [...doors, [hi, hi] as const]) {
      if (a - x > 0.05) {
        const mid = (x + a) / 2;
        colliders.push({ kind: "box", cx: frame.px + mid * cs, cz: frame.pz - mid * sn, hw: (a - x) / 2, hd: Math.max(0.1, d / 2), yaw, y0: frame.py, y1: frame.py + top });
      }
      x = Math.max(x, b);
    }
  } else if (pt.shape === "lathe") {
    const r = Math.max(0.1, ...(scaledPart(pt, scale).profile ?? [[w / 2, 0]]).map((q) => q[0]));
    colliders.push({ kind: "circle", x: frame.px, z: frame.pz, r, y0: frame.py, y1: frame.py + h });
  } else if (pt.shape !== "sweep") colliders.push({ kind: "circle", x: frame.px, z: frame.pz, r: Math.max(0.15, Math.min(w, d) * 0.45), y0: frame.py, y1: frame.py + h });
}

const part = (shape: Part["shape"], over: Partial<Part> = {}): Part => ({ shape, at: [0, 0, 0], size: [1, 1, 1], rot: [0, 0, 0], material: "pearl", pattern: "plain", glow: 0, sides: 0, taper: 1, ...over });

/** a being of any body, in its own frame (feet or base at 0, facing +z) */
function beingGen(P: Painter, body: Body, w: number, h: number, d: number, pose: number, mats: Record<Material, Mat>, M: Mat) {
  const glowMat: Mat = { ...M, emit: Math.max(M.emit ?? 0, 0.7), alpha: Math.min(1, M.alpha + 0.2) };
  const at = (x: number, y: number, z: number, rot: Vec = [0, 0, 0]): Frame => {
    const f = P.frameOf;
    const r = rotationOf(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
    const yawM = f.m ?? [f.cos, 0, f.sin, 0, 1, 0, -f.sin, 0, f.cos];
    const Mx = mulM(yawM, r.m);
    const q = quatFromBasis(Mx[0], Mx[3], Mx[6], Mx[1], Mx[4], Mx[7], Mx[2], Mx[5], Mx[8]);
    const ql = Math.hypot(...q) || 1;
    return { px: f.px + yawM[0] * x + yawM[1] * y + yawM[2] * z, py: f.py + yawM[3] * x + yawM[4] * y + yawM[5] * z, pz: f.pz + yawM[6] * x + yawM[7] * y + yawM[8] * z, cos: 1, sin: 0, qy: 0, qw: 1, m: Mx, q: [q[0] / ql, q[1] / ql, q[2] / ql, q[3] / ql] };
  };
  const draw = (shape: Part["shape"], x: number, y: number, z: number, size: Vec, rot: Vec = [0, 0, 0], mat: Mat = M, over: Partial<Part> = {}) =>
    SHAPE_GENS[shape](P.inFrame(at(x, y, z, rot), mat, Math.min(P.sp, Math.max(0.02, Math.min(...size) * 0.4))), size[0], size[1], size[2], part(shape, over), 7);
  const k = h / 1.75;
  switch (body) {
    case "humanoid": figureGen(P, w, h, pose || 0.4, mats, M); break;
    case "tall": {
      // elongated, a crest of light above the head
      figureGen(P, w * 0.8, h, pose || 0.4, mats, M);
      draw("column", 0, h * 0.98, 0, [0.12 * k, 0.35 * k, 0.12 * k], [0, 0, 0], glowMat, { taper: 0 });
      draw("ring", 0, h * 1.02, -0.05 * k, [0.5 * k, 0.03 * k, 0.5 * k], [0, 70, 0], glowMat);
      break;
    }
    case "winged": {
      figureGen(P, w, h, pose || 0.4, mats, M);
      for (const s of [-1, 1]) {
        for (let f = 0; f < 7; f++) {
          const spread = 20 + f * 14;
          draw("strand", s * 0.16 * k, 1.3 * k, -0.12 * k, [0.09 * k, (0.7 + f * 0.1) * k, 0.25 * k], [s * 90, -10, s * (spread - 90)], M);
        }
      }
      break;
    }
    case "orb": {
      // a being of light: a bright core, turning rings, a falling trail
      const r = Math.max(0.2, w / 2);
      draw("sphere", 0, h * 0.6 - r, 0, [r * 2, r * 2, r * 2], [0, 0, 0], glowMat);
      draw("ring", 0, h * 0.6 - 0.02, 0, [r * 3.4, 0.05, r * 3.4], [0, 25, 0], M);
      draw("ring", 0, h * 0.6 - 0.02, 0, [r * 3, 0.04, r * 3], [60, -35, 10], M);
      draw("cloud", 0, 0, 0, [r * 1.2, h * 0.5, r * 1.2], [0, 0, 0], { ...glowMat, alpha: 0.35 }, { glow: 0.6 });
      break;
    }
    case "serpent": {
      const L = Math.max(3, d * 4, w * 8);
      const n = Math.max(24, Math.round(L / Math.min(P.sp, 0.06)));
      const th = Math.max(0.12, w * 0.3);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const z = (t - 0.5) * L, x = Math.sin(t * Math.PI * 3) * L * 0.08, y = th + (t > 0.8 ? (t - 0.8) * 5 * (h - th) : 0);
        const r = th * (t > 0.92 ? 1.25 : 0.4 + 0.6 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5));
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2;
          const res = patternAt("scales", a * r, t * L, 3);
          P.surfel(x + Math.cos(a) * r, y + Math.sin(a) * r, z, Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2), 0, 0, 0, 1, r * 0.55, (L / n) * 0.7, res.tone, res.edge);
        }
      }
      break;
    }
    case "quadruped": {
      const L = Math.max(1, d), body = h * 0.45;
      draw("sphere", 0, h * 0.5, -L * 0.05, [w, body, L], [0, 0, 0], M, { pattern: "scales" });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) draw("column", sx * w * 0.3, 0, sz * L * 0.32, [w * 0.18, h * 0.55, w * 0.18], [0, 0, 0], M, { taper: 0.7 });
      draw("column", 0, h * 0.72, L * 0.38, [w * 0.3, h * 0.4, w * 0.3], [0, 35, 0], M, { taper: 0.7 });
      draw("sphere", 0, h * 0.95, L * 0.62, [w * 0.42, h * 0.28, w * 0.55], [0, 0, 0], M);
      draw("strand", 0, h * 0.62, -L * 0.48, [w * 0.1, h * 0.3, -L * 0.3], [180, 0, 0], M);
      break;
    }
    case "tree": {
      draw("column", 0, 0, 0, [w * 0.35, h * 0.62, w * 0.35], [0, 0, 0], mats.wood, { taper: 0.75, pattern: "veins" });
      for (const s of [-1, 1]) draw("strand", s * w * 0.12, h * 0.45, 0, [w * 0.12, h * 0.35, s * w * 0.6], [0, 0, 0], mats.wood);
      draw("cloud", 0, h * 0.55, 0, [w * 1.4, h * 0.5, w * 1.4], [0, 0, 0], mats.foliage);
      for (const s of [-1, 1]) draw("sphere", s * w * 0.07, h * 0.5, w * 0.17, [0.05, 0.05, 0.05], [0, 0, 0], glowMat);
      break;
    }
    case "crystal": {
      draw("crystal", 0, 0, 0, [w, h, Math.max(w * 0.8, d)], [0, 0, 0], M);
      draw("sphere", 0, h * 0.28, 0, [w * 0.25, w * 0.25, w * 0.25], [0, 0, 0], glowMat);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        draw("crystal", Math.cos(a) * w * 0.9, h * (0.4 + 0.12 * i), Math.sin(a) * w * 0.9, [w * 0.25, h * 0.25, w * 0.25], [i * 40, 20, 15], M);
      }
      break;
    }
  }
  void d;
}

/** the sky: bodies at their bearings, a nebula, an aurora and far stars (around the arrival) */
function skyGen(sink: Sink, sky: Sky, m: Manifest, mats: Record<Material, Mat>, light: Light) {
  const r = rng(m.seed + 4242);
  const [sx, , sz] = m.spawn;
  const P = new Painter(sink, yawFrame(0, 0, 0, 0), mats.pearl, light, r, 1);
  const far = 120;
  for (const b of sky.bodies) {
    const az = b.azimuth * DEG, el = b.elevation * DEG;
    const x = sx + Math.sin(az) * Math.cos(el) * far, z = sz - Math.cos(az) * Math.cos(el) * far, y = Math.sin(el) * far;
    const base = b.color ? hex(b.color) : b.kind === "sun" ? hex(m.style.palette[1] ?? "#E3A86A") : hex(m.style.palette[0]);
    const mat: Mat = { base, alpha: 1, grain: 0.1, edgeGlow: mix(base, [1, 1, 1], 0.5), emit: b.kind === "sun" ? 1 : 0.75 };
    const R = b.size;
    const sp = Math.max(0.5, R / 16);
    const draw = (shape: Part["shape"], rot: Vec, size: Vec, over: Partial<Part>, mm: Mat) => {
      const rr = rotationOf(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
      SHAPE_GENS[shape](P.inFrame({ px: x, py: y - size[1] / 2, pz: z, cos: 1, sin: 0, qy: 0, qw: 1, m: rr.m, q: rr.q }, mm, sp), size[0], size[1], size[2], part(shape, over), 11);
    };
    draw("sphere", [0, 0, 0], [R, R, R], { pattern: b.kind === "planet" || b.kind === "ringed" ? "bands" : "plain" }, mat);
    if (b.kind === "ringed") draw("ring", [20, 18, 12], [R * 2.4, R * 0.05, R * 2.4], {}, { ...mat, alpha: 0.6 });
    // a soft halo
    for (let i = 0; i < 160; i++) {
      const a = r() * Math.PI * 2, rr = (R / 2) * (1.1 + r() * (b.kind === "sun" ? 1.6 : 0.8)), s = R * (0.08 + r() * 0.12);
      sink.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z, s, s, s, 0, 0, 0, 1, 0.07, base[0], base[1], base[2]);
    }
  }
  // the nebula: vast faint clouds high over the far side
  if (sky.nebula) {
    const c = hex(sky.nebula);
    const n = Math.round(500 * sky.nebulaK) + 80;
    for (let i = 0; i < n; i++) {
      const az = (r() - 0.5) * 2.4 + (r() < 0.5 ? 0 : 0.6), el = 0.25 + r() * 0.7;
      const x = sx + Math.sin(az) * Math.cos(el) * 150, z = sz - Math.cos(az) * Math.cos(el) * 150, y = Math.sin(el) * 150;
      const s = 6 + r() * 16;
      const k = 0.6 + 0.6 * fbm3(az * 2, el * 2, 1);
      sink.push(x, y, z, s, s * 0.6, s, 0, 0, 0, 1, (0.02 + 0.05 * r()) * (0.5 + sky.nebulaK), c[0] * k, c[1] * k, c[2] * k);
    }
  }
  // the aurora: curtains of light rising over the horizon
  if (sky.aurora) {
    const c = hex(sky.aurora);
    for (let cur = 0; cur < 3; cur++) {
      const a0 = -0.9 + cur * 0.7;
      for (let i = 0; i < 260; i++) {
        const t = i / 260, az = a0 + t * 0.9;
        const wave = Math.sin(t * 9 + cur) * 6;
        const x = sx + Math.sin(az) * (95 + wave), z = sz - Math.cos(az) * (95 + wave);
        for (let j = 0; j < 6; j++) {
          const y = 18 + j * 5 + r() * 4;
          const a = 0.16 * (1 - j / 6);
          sink.push(x, y, z, 1.2, 3.2, 1.2, 0, 0, 0, 1, a, c[0] * 1.4, c[1] * 1.4, c[2] * 1.4);
        }
      }
    }
  }
  // far stars on the dome
  const stars = Math.round(sky.stars * 2600);
  for (let i = 0; i < stars; i++) {
    const az = r() * Math.PI * 2, el = Math.asin(r() * 0.98);
    const x = sx + Math.sin(az) * Math.cos(el) * 170, z = sz - Math.cos(az) * Math.cos(el) * 170, y = Math.sin(el) * 170;
    const s = 0.12 + r() * 0.3;
    const warm = r() < 0.3;
    sink.push(x, y, z, s, s, s, 0, 0, 0, 1, 0.5 + r() * 0.5, warm ? 1 : 0.85, warm ? 0.92 : 0.9, warm ? 0.8 : 1);
  }
}

/** which ground a terrain is (its variant, else its material) */
function terrainVariant(o: SceneObject): TerrainVariant {
  return (o.variant as TerrainVariant | undefined) ?? terrainForm(o.material);
}

const GENERATORS: Record<Exclude<Kind, "figure" | "form" | "being">, Gen> & { figure: Gen } = {
  floor: floorGen,
  wall: wallGen,
  archway: archwayGen,
  column: columnGen,
  dome: domeGen,
  vault: vaultGen,
  tower: towerGen,
  bridge: bridgeGen,
  garden: gardenGen,
  water: waterGen,
  canopy: canopyGen,
  stairs: stairsGen,
  roof: roofGen,
  vessel: vesselGen,
  figure: (P, w, h, d, _o, mats) => figureGen(P, w, h, d, mats),
  terrain: terrainGen,
  mountain: mountainGen,
  moon: moonGen,
  tree: treeGen,
  rock: rockGen,
  fire: fireGen,
  tent: tentGen,
  pyramid: pyramidGen,
  obelisk: obeliskGen,
  house: houseGen,
  statue: statueGen,
};

/* ---------------- walking ---------------- */

const toLocal = (s: { cx: number; cz: number; yaw: number }, x: number, z: number) => {
  const dx = x - s.cx, dz = z - s.cz;
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return [dx * c - dz * n, dx * n + dz * c] as const; // the inverse of the yaw used to place it
};

/** the height to stand on at (x, z), choosing the surface nearest the current footing; null = nowhere to stand */
export function groundAt(c: Compiled, x: number, z: number, footing: number): number | null {
  let best: number | null = null;
  for (const s of c.walkable) {
    const [lx, lz] = toLocal(s, x, z);
    if (Math.abs(lx) > s.hw || Math.abs(lz) > s.hd) continue;
    const top = s.top(lx, lz);
    if (top > footing + 0.65) continue; // too high a step
    if (best === null || Math.abs(top - footing) < Math.abs(best - footing)) best = top;
  }
  // the manifest's walk paths count only where no built surface does
  if (best !== null) return best;
  for (const k of c.corridors) {
    const abx = k.b[0] - k.a[0], abz = k.b[2] - k.a[2];
    const L2 = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((x - k.a[0]) * abx + (z - k.a[2]) * abz) / L2));
    const px = k.a[0] + abx * t, pz = k.a[2] + abz * t;
    if ((x - px) ** 2 + (z - pz) ** 2 > k.r * k.r) continue;
    const top = k.a[1] + (k.b[1] - k.a[1]) * t - 1.65;
    if (top > footing + 0.65) continue;
    if (best === null || Math.abs(top - footing) < Math.abs(best - footing)) best = top;
  }
  return best;
}

/** does a body (radius 0.25 m, from the feet to the eyes) at (x, z) run into anything solid? */
export function blocked(c: Compiled, x: number, z: number, feet: number): boolean {
  const body = 0.25, head = feet + 1.75;
  for (const k of c.colliders) {
    if (k.y1 < feet + 0.35 || k.y0 > head) continue; // stepped over, or passed beneath
    if (k.kind === "circle") {
      if ((x - k.x) ** 2 + (z - k.z) ** 2 < (k.r + body) ** 2) return true;
    } else {
      const [lx, lz] = toLocal(k, x, z);
      if (Math.abs(lx) < k.hw + body && Math.abs(lz) < k.hd + body) return true;
    }
  }
  return false;
}

/** where a walking track puts a figure at time t: along its path from start to end; its yaw and stride */
export function walkAt(track: Track, t: number): { x: number; y: number; z: number; yaw: number; stride: number } {
  const path = track.path ?? [];
  if (path.length < 2) return { x: path[0]?.[0] ?? 0, y: path[0]?.[1] ?? 0, z: path[0]?.[2] ?? 0, yaw: 0, stride: 0 };
  const segs: number[] = [];
  let L = 0;
  for (let i = 1; i < path.length; i++) {
    const s = Math.hypot(path[i][0] - path[i - 1][0], path[i][2] - path[i - 1][2]);
    segs.push(s);
    L += s;
  }
  const u = clamp01((t - track.start) / Math.max(0.001, track.end - track.start));
  let dist = u * L;
  const travelled = dist;
  for (let i = 0; i < segs.length; i++) {
    if (dist <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? Math.min(1, dist / segs[i]) : 0;
      const a = path[i], b = path[i + 1];
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), stride: travelled / 0.72 };
    }
    dist -= segs[i];
  }
  return { x: path[0][0], y: path[0][1], z: path[0][2], yaw: 0, stride: 0 };
}
