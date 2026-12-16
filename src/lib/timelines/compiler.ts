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

import type { Kind, Manifest, Material, SceneObject, Track, Vec } from "./manifest.ts";
import { fbm3, noise3, rng, type Rng } from "./rng.ts";

export const COMPILER_VERSION = "lm-0.1.0";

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

interface Mat { base: RGB; alpha: number; grain: number; edgeGlow: RGB }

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
  };
}

/* ---------------- the surfel emitter: object frame → world, with shading ---------------- */

interface Frame {
  px: number; py: number; pz: number;
  cos: number; sin: number;
  qy: number; qw: number; // the yaw as a quaternion
}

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
    // world position and normal (yaw about y)
    const wx = f.px + x * f.cos + z * f.sin;
    const wz = f.pz - x * f.sin + z * f.cos;
    const wy = f.py + y;
    const wnx = nx * f.cos + nz * f.sin, wnz = -nx * f.sin + nz * f.cos;
    // light: a soft key from above-front, an ambient floor, creases kept dark
    const L = this.light;
    const lam = Math.abs(wnx * L.lx + ny * L.ly + wnz * L.lz);
    const grain = 1 + (fbm3(wx * 1.7, wy * 1.7, wz * 1.7) - 0.5) * 2 * M.grain;
    const k = (L.ambient + (1 - L.ambient) * (0.35 + 0.65 * lam)) * tone * grain;
    const e = clamp01(edge);
    // the luminous memory edges: brighter, warmer and more opaque than the face they bound
    const cr = M.base[0] * k * (1 - e * 0.4) + M.edgeGlow[0] * e * 1.05;
    const cg = M.base[1] * k * (1 - e * 0.4) + M.edgeGlow[1] * e * 1.05;
    const cb = M.base[2] * k * (1 - e * 0.4) + M.edgeGlow[2] * e * 1.05;
    const a = clamp01(M.alpha * (1 - L.translucency * 0.85) * alphaK + e * 0.38);
    // orientation: local basis (u, v, n) then the object's yaw
    const [bx, by, bz, bw] = quatFromBasis(ux, uy, uz, vx, vy, vz, nx, ny, nz);
    const qx = f.qw * bx + f.qy * bz;
    const qy = f.qw * by + f.qy * bw;
    const qz = f.qw * bz - f.qy * bx;
    const qw = f.qw * bw - f.qy * by;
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
function areaOf(o: SceneObject): number {
  const [w, h, d] = o.size;
  const n = o.repeat?.count ?? 1;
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
  for (const o of m.objects) { const sp = DETAIL_SPACING[o.detail - 1]; est += areaOf(o) / (sp * sp); }
  // (and where the device has room to spare, draw finer — down to 0.62 of the base spacing)
  const widen = Math.max(0.62, Math.sqrt(est / Math.max(20_000, opts.budget)));

  const layers: CompiledLayer[] = [];
  const walkable: Walkable[] = [];
  const colliders: Collider[] = [];
  const anchors: Record<string, Vec> = {};

  for (const o of m.objects) {
    const sp = DETAIL_SPACING[o.detail - 1] * widen;
    const n = o.repeat?.count ?? 1;
    const step = o.repeat?.step ?? [0, 0, 0];
    const yaw = o.yawDeg * DEG;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const [w, h, d] = o.size;
    const tracks = m.tracks.filter((t) => t.objectId === o.id);
    const frameAt = (i: number, figureLocal = false): Frame =>
      figureLocal
        ? { px: 0, py: 0, pz: 0, cos: 1, sin: 0, qy: 0, qw: 1 }
        : { px: o.position[0] + step[0] * i, py: o.position[1] + step[1] * i, pz: o.position[2] + step[2] * i, cos, sin, qy: Math.sin(yaw / 2), qw: Math.cos(yaw / 2) };
    anchors[o.id] = [o.position[0], o.position[1] + Math.min(5, Math.max(1.2, h * 0.6)), o.position[2]];

    // walking and collision, declared from the same geometry the surfels are drawn from
    for (let i = 0; i < n; i++) {
      const f = frameAt(i);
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
        default: break;
      }
    }

    const mat = mats[o.material];
    const seedOf = (i: number) => (m.seed ^ (hashStr(o.id) * 31 + i * 7919)) >>> 0;

    if (o.kind === "figure") {
      layers.push({
        id: o.id,
        kind: o.kind,
        tracks,
        figure: { height: h },
        origin: [o.position[0], o.position[1], o.position[2]],
        build: (sink) => {
          const P = new Painter(sink, frameAt(0, true), mat, light, rng(seedOf(0)), Math.min(sp, 0.06));
          figureGen(P, w, h, d, mats);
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
          GENERATORS[o.kind](P, w, h, d, o, mats, i);
        }
      },
    });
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
        const e = Math.max(o.size[0], o.size[2]) / 2;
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

type Gen = (P: Painter, w: number, h: number, d: number, o: SceneObject, mats: Record<Material, Mat>, index: number) => void;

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

/** a figure: articulated volumes (head, robe, arms, legs) facing +z, feet at y = 0; draped fabric folds in the robe */
function figureGen(P: Painter, w: number, h: number, d: number, mats: Record<Material, Mat>) {
  const k = h / 1.75;
  const shoulder = 1.42 * k, hem = 0.18 * k;
  // robe: an elliptic frustum with folds
  P.revolve(0, 0, (t) => [((0.2 + (1 - t) * 0.1) * k), hem + t * (shoulder - hem)], 0, Math.PI * 2, shoulder - hem, (t, ang) => {
    const fold = Math.sin(ang * 7 + t * 5);
    return { tone: 0.9 + 0.18 * fold, edge: fold > 0.85 ? 0.6 : 0, alpha: 0.85 };
  }, 0.5);
  // head and neck
  P.blob(0, 1.6 * k, 0, 0.1 * k, 0.12 * k, 0.11 * k, 220, 0.025 * k, 1.1, mats.pearl, 0.9);
  P.revolve(0, 0, (t) => [0.05 * k, shoulder + t * 0.08 * k], 0, Math.PI * 2, 0.08 * k, () => ({ tone: 1 }), 0.4);
  // shoulders
  P.blob(0, shoulder, 0, 0.24 * k, 0.07 * k, 0.13 * k, 140, 0.03 * k, 1.05, undefined, 0.8);
  // arms (hanging; the walking shader swings them)
  for (const s of [-1, 1]) {
    P.revolve(s * 0.27 * k, 0, (t) => [0.045 * k, shoulder - t * 0.62 * k], 0, Math.PI * 2, 0.62 * k, () => ({ tone: 0.95, alpha: 0.9 }), 0.4);
    P.revolve(s * 0.09 * k, 0, (t) => [0.05 * k, t * (hem + 0.4 * k)], 0, Math.PI * 2, hem + 0.4 * k, () => ({ tone: 0.85, alpha: 0.75 }), 0.4);
  }
  void w; void d;
}

const GENERATORS: Record<Exclude<Kind, "figure">, Gen> & { figure: Gen } = {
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
