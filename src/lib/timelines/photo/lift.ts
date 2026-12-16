/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — A PHOTOGRAPH LIFTED INTO GHOSTLY MATTER            */
/*  (Akashic, 2026-12-16; the founder's Route A).                      */
/*                                                                     */
/*  One view = a photograph the Mirror's scene was painted as, and its */
/*  estimated depth. Every sampled pixel becomes an oriented Gaussian  */
/*  at its place in space, seen from where the photograph was taken.   */
/*  The ghost is in how it is made, not added on top:                  */
/*   · flat splats face the original camera — step aside and they      */
/*     stretch, like a spatial recording seen from where it never was;  */
/*   · where depth breaks (an edge, a doorway, a figure) the matter     */
/*     streaks across the gap and thins, instead of tearing;            */
/*   · a halftone screen in the photograph's own pixels gives the dot   */
/*     grain; the sky and the far haze dissolve into the dark.          */
/*  Pure: the same pixels, depth and settings give the same matter.    */
/* ------------------------------------------------------------------ */

/** the turn between a photographic memory's views (radians) and its lens's horizontal field of view (24 mm on 16:9 ≈ 74°) */
export const PHOTO_TURN = (60 * Math.PI) / 180;
export const PHOTO_HFOV = 1.25;

export interface PhotoView {
  /** RGBA pixels of the photograph */
  rgba: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
  /** relative inverse depth (larger = nearer), any scale, row-major */
  depth: Float32Array | number[];
  depthWidth: number;
  depthHeight: number;
  /** where the camera looked (radians, 0 = −z, positive turns left) and its horizontal field of view */
  yaw: number;
  hfov: number;
  /** where it was taken, relative to the arrival ([x, z] metres) */
  at?: [number, number];
  /** its share of the device's budget */
  weight?: number;
}

export interface LiftOptions {
  /** the most splats this view may become */
  budget: number;
  /** eye position the photograph was taken from */
  eye?: [number, number, number];
  /** nearest and farthest depth in metres */
  near?: number;
  far?: number;
  /** 0–1: how strong the halftone screen is */
  halftone?: number;
  /** 0–1: how far the matter streaks across breaks in depth */
  streak?: number;
  /** a seed for the sub-pixel jitter */
  seed?: number;
}

export type Push = (x: number, y: number, z: number, sx: number, sy: number, sz: number, qx: number, qy: number, qz: number, qw: number, a: number, r: number, g: number, b: number) => void;

/** a small deterministic generator for sub-pixel jitter */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1_000_000) / 1_000_000; };
}

/** quaternion from an orthonormal basis (columns u, v, n) */
function quat(ux: number, uy: number, uz: number, vx: number, vy: number, vz: number, nx: number, ny: number, nz: number): [number, number, number, number] {
  const tr = ux + vy + nz;
  let q: [number, number, number, number];
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q = [(vz - ny) * s, (nx - uz) * s, (uy - vx) * s, 0.25 / s]; }
  else if (ux > vy && ux > nz) { const s = 2 * Math.sqrt(1 + ux - vy - nz); q = [0.25 * s, (vx + uy) / s, (nx + uz) / s, (vz - ny) / s]; }
  else if (vy > nz) { const s = 2 * Math.sqrt(1 + vy - ux - nz); q = [(vx + uy) / s, 0.25 * s, (ny + vz) / s, (nx - uz) / s]; }
  else { const s = 2 * Math.sqrt(1 + nz - ux - vy); q = [(nx + uz) / s, (ny + vz) / s, 0.25 * s, (uy - vx) / s]; }
  const l = Math.hypot(...q) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

/** robust range of the depth map (ignoring the extreme 1%) */
function depthRange(d: ArrayLike<number>): [number, number] {
  const n = d.length, step = Math.max(1, Math.floor(n / 4096));
  const s: number[] = [];
  for (let i = 0; i < n; i += step) if (Number.isFinite(d[i])) s.push(d[i]);
  s.sort((a, b) => a - b);
  const lo = s[Math.floor(s.length * 0.01)] ?? 0, hi = s[Math.floor(s.length * 0.99)] ?? 1;
  return [lo, hi > lo ? hi : lo + 1];
}

/**
 * lift one photograph into ghostly matter: returns how many splats were pushed
 */
export function liftView(v: PhotoView, opts: LiftOptions, push: Push): number {
  const eye = opts.eye ?? [0, 1.65, 0];
  const near = opts.near ?? 1.4, far = opts.far ?? 48;
  const halftone = opts.halftone ?? 0.22, streak = opts.streak ?? 0.45;
  const r = rng(opts.seed ?? 7);
  const W = v.width, H = v.height;
  const aspect = W / H;
  const tanX = Math.tan(v.hfov / 2), tanY = tanX / aspect;
  // sample on a grid sized to the budget
  const stride = Math.max(1, Math.sqrt((W * H) / Math.max(1000, opts.budget)));
  const nx = Math.floor(W / stride), ny = Math.floor(H / stride);
  const [lo, hi] = depthRange(v.depth);
  const invNear = 1 / near, invFar = 1 / far;
  /** metric depth along the view axis at photo coordinates (u, v ∈ 0..1) */
  const zAt = (u: number, w: number) => {
    const dx = Math.min(v.depthWidth - 1, Math.max(0, Math.round(u * (v.depthWidth - 1))));
    const dy = Math.min(v.depthHeight - 1, Math.max(0, Math.round(w * (v.depthHeight - 1))));
    const t = (v.depth[dy * v.depthWidth + dx] - lo) / (hi - lo); // 1 near … 0 far
    const k = Math.min(1, Math.max(0, t));
    return { z: 1 / (invFar + k * (invNear - invFar)), k };
  };
  // the view's own frame: forward f, right s, up (0,1,0); yaw turns the forward about +y
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
  const fx = -sy, fz = -cy, rx = cy, rz = -sy;
  const pixAng = (2 * tanX) / nx; // the angular size of one sample (in tangent units)
  let count = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const u = (i + 0.5 + (r() - 0.5) * 0.6) / nx, w = (j + 0.5 + (r() - 0.5) * 0.6) / ny;
      const px = Math.min(W - 1, Math.floor(u * W)), py = Math.min(H - 1, Math.floor(w * H));
      const o = (py * W + px) * 4;
      const cr = v.rgba[o] / 255, cg = v.rgba[o + 1] / 255, cb = v.rgba[o + 2] / 255;
      const { z, k } = zAt(u, w);
      // the sky and the farthest haze are not matter: they dissolve into the void
      if (k < 0.035) continue;
      // the camera-space ray through (u, w), scaled to depth z
      const tx = (u * 2 - 1) * tanX, ty = (1 - w * 2) * tanY;
      const cxs = tx * z, cys = ty * z;
      const X = eye[0] + fx * z + rx * cxs, Y = eye[1] + cys, Z = eye[2] + fz * z + rz * cxs;
      // depth breaks: compare with the neighbours to the right and below
      const zr = zAt(Math.min(1, u + 1 / nx), w).z, zd = zAt(u, Math.min(1, w + 1 / ny)).z;
      const gx = (zr - z) / z, gy = (zd - z) / z;
      const g = Math.hypot(gx, gy);
      // the splat faces where the photograph was taken from (the ray back to the eye)
      const dl = Math.hypot(fx * z + rx * cxs, cys, fz * z + rz * cxs) || 1;
      const nX = -(fx * z + rx * cxs) / dl, nY = -cys / dl, nZ = -(fz * z + rz * cxs) / dl;
      // in-plane axes: the image's right and up, made orthogonal to the normal
      let ax = rx, ay = 0, az = rz;
      const d1 = ax * nX + ay * nY + az * nZ;
      ax -= d1 * nX; ay -= d1 * nY; az -= d1 * nZ;
      const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      const bx = nY * az - nZ * ay, by = nZ * ax - nX * az, bz = nX * ay - nY * ax;
      // footprint of one sample at this depth, a little overlap so surfaces close
      const foot = z * pixAng * 0.58;
      let su = foot, sv = foot;
      // across a break the matter streaks: stretched along the break's direction, thinner, fainter
      let alpha = 0.9;
      if (g > 0.12 && streak > 0) {
        const s = Math.min(6, 1 + g * 10 * streak);
        if (Math.abs(gx) >= Math.abs(gy)) su *= s; else sv *= s;
        alpha *= 0.4 + 0.6 / Math.sqrt(s);
      }
      // the halftone screen, in the photograph's own pixels (45°, dots sized by brightness)
      if (halftone > 0) {
        const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
        const cell = 3.2;
        const hx = (px + py) / cell, hy = (px - py) / cell;
        const dd = Math.hypot(hx - Math.round(hx), hy - Math.round(hy)); // 0 at a dot's centre … ~0.7
        const dot = dd < 0.18 + 0.42 * lum ? 1 : 0.35;
        alpha *= 1 - halftone + halftone * dot;
      }
      // far matter thins into the dark (the memory fades where it was never close)
      alpha *= 0.55 + 0.45 * Math.min(1, k * 2.2);
      const [qx, qy, qz, qw] = quat(ax, ay, az, bx, by, bz, nX, nY, nZ);
      push(X, Y, Z, su, sv, foot * 0.1, qx, qy, qz, qw, Math.min(0.98, alpha), cr, cg, cb);
      count++;
    }
  }
  return count;
}
