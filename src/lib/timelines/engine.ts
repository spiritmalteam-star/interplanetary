/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — THE ENGINE (browser only; loaded on entry).        */
/*                                                                     */
/*  Three.js + Spark 2.4 (WebGL2). The compiler raises the manifest    */
/*  into surfels; here each object becomes a SplatMesh whose splats a  */
/*  small dyno program moves on the GPU — emergence, materialize,      */
/*  sway, ripple, independent echo layers, walking figures. Every      */
/*  motion is a pure function of the scene's own clock t (pause,       */
/*  scrub and reverse rebuild the same state); the camera moves on its */
/*  own, free while time stands still. Leaving disposes every GPU      */
/*  resource, loop and listener.                                       */
/* ------------------------------------------------------------------ */

import * as THREE from "three";
import { dyno, PackedSplats, SparkRenderer, SplatMesh } from "@sparkjsdev/spark";
import type { Manifest, Vec } from "./manifest.ts";
import { blocked, compileManifest, groundAt, walkAt, type Compiled, type Sink } from "./compiler.ts";
import { liftView, type PhotoView } from "./photo/lift.ts";

export interface EngineState {
  t: number;
  playing: boolean;
  speed: number;
  journey: boolean;
  fps: number;
  frameMs: number;
  dpr: number;
  splats: number;
  hotspots: { objectId: string; x: number; y: number; visible: boolean; near: boolean }[];
  lost: boolean;
}

export interface EngineOptions {
  mobile: boolean;
  reducedMotion: boolean;
  onProgress?: (label: string, fraction: number) => void;
  onState?: (s: EngineState) => void;
  /** aborts a world still being raised (the visitor left during loading) */
  signal?: AbortSignal;
  /** a fixed pixel ratio (no adaptation) — for comparable screenshots */
  fixedDpr?: number;
  /**
   * a photographic memory (the founder's Route A): photographs of the scene with their depth, lifted into ghostly
   * matter around the visitor. The manifest still gives the title, time and story; its built matter is not drawn.
   */
  photo?: { views: PhotoView[] };
}

export interface EngineHandle {
  play(): void;
  pause(): void;
  toggle(): void;
  seek(t: number): void;
  setSpeed(s: number): void;
  setEchoOpacity(v: number): void;
  setJourney(on: boolean): void;
  /** a photograph that arrived after entry (a side view) joins the memory where it was taken */
  addPhotoView(view: PhotoView): Promise<void>;
  setStick(x: number, y: number): void;
  turn(dir: number): void;
  lookAt(objectId: string): void;
  resetView(): void;
  /** stand somewhere (on walkable ground only) looking a given way — for guided views and screenshots */
  placeAt(x: number, z: number, yaw: number, pitch?: number): boolean;
  dispose(): void;
}

/** can this device raise a world at all? */
export function canRender(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

type F = ReturnType<typeof dyno.dynoFloat>;
type V3 = ReturnType<typeof dyno.dynoVec3<THREE.Vector3>>;
type U = F | V3;

const HASH = /* glsl */ `
vec3 lmHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}`;

/* an object's matter: emergence from the visitor outward, materialize windows, sway, ripple, a slow breath; depth haze */
const MATTER = /* glsl */ `
  vec3 c = G.center;
  vec3 h = lmHash3(c * 7.31 + 0.17);
  float dist = length(c - spawn);
  float delay = h.x * 0.35 + clamp(dist / 60.0, 0.0, 1.0) * 0.5;
  float p = clamp((emerge - delay) / 0.22, 0.0, 1.0);
  if (matK > 0.0) {
    float q = clamp(((t - matS) / max(0.1, matE - matS)) * 1.3 - h.y * 0.3, 0.0, 1.0);
    p *= q;
  }
  float e = p * p * (3.0 - 2.0 * p);
  vec3 scatter = (h - 0.5) * vec3(5.0, 2.5, 5.0) * (1.0 + matK * 2.0) + vec3(0.0, 1.5 + h.y * 3.0, 0.0);
  vec3 pos = mix(c + scatter, c, e);
  float win = smoothstep(trS, trS + 1.0, t) * (1.0 - smoothstep(trE - 1.0, trE, t));
  float sw = swayK * win * motion * clamp((c.y - baseY) * 0.45, 0.0, 1.0);
  pos.x += sw * 0.14 * sin(t * 1.3 + c.x * 0.7 + c.z * 0.5);
  pos.z += sw * 0.07 * sin(t * 1.1 + c.z * 0.6);
  // the Mirror's motions: a form that floats, turns about its centre (an arrangement turning is an orbit), or pulses with light
  vec3 rel = pos - orig;
  float sa = spinK * motion * t * 0.25;
  pos = orig + vec3(rel.x * cos(sa) + rel.z * sin(sa), rel.y, -rel.x * sin(sa) + rel.z * cos(sa));
  pos.y += floatK * motion * 0.45 * sin(t * 0.7 + orig.x * 0.13 + orig.z * 0.07);
  float rp = rippleK * win * motion;
  pos.y += rp * 0.07 * (sin(c.x * 1.3 + t * 1.7) + sin(c.z * 0.9 - t * 1.2));
  vec3 col = G.rgba.rgb + vec3(0.9, 0.85, 0.7) * rp * pow(max(0.0, sin(c.x * 2.1 + c.z * 1.7 + t * 2.3)), 18.0) * 0.6;
  float breath = 0.93 + 0.07 * sin(t * 0.6 + dot(c, vec3(0.31, 0.21, 0.43)));
  col *= 1.0 + pulseK * motion * 0.45 * (0.5 + 0.5 * sin(t * 1.7 + c.y * 0.4));
  float d = distance(c, cam);
  float haze = smoothstep(16.0, 75.0, d) * hazeK;
  col = mix(col, bg + vec3(0.05, 0.06, 0.09), haze * 0.7);
  O.center = pos;
  O.rgba = vec4(col, G.rgba.a * e * breath * (1.0 - haze * 0.45));`;

/* an echo layer: the same matter, displaced on its own slow track, a small fraction of its opacity, warmed toward gold */
const ECHO = /* glsl */ `
  vec3 c = G.center;
  vec3 h = lmHash3(c * 3.7 + 1.3);
  float win = smoothstep(trS, trS + 2.0, t) * (1.0 - smoothstep(trE - 2.0, trE, t));
  float ph = t * 0.35 + h.x * 0.6;
  vec3 off = vec3(sin(ph * 1.3), 0.35 * sin(ph * 0.9 + 1.7), cos(ph * 1.1)) * (0.25 + 0.5 * echoK);
  vec3 pos = c + off * motion + vec3(0.0, 0.15 * sin(t * 0.5 + h.z * 6.28), 0.0);
  vec3 col = mix(G.rgba.rgb, gold, 0.45);
  float d = distance(c, cam);
  O.center = pos;
  O.rgba = vec4(col, G.rgba.a * echoK * win * min(1.0, emerge) * (1.0 - smoothstep(16.0, 75.0, d) * 0.6));`;

/* a figure: legs and arms swing with the stride, the robe sways, a shimmer runs through it */
const FIGURE = /* glsl */ `
  vec3 c = G.center;
  vec3 h = lmHash3(c * 13.7);
  float k = height / 1.75;
  float sw = sin(stride * 3.14159) * amp * motion;
  float side = c.x < 0.0 ? -1.0 : 1.0;
  if (c.y < 0.62 * k && abs(c.x) < 0.2 * k) {
    float ang = side * sw * 0.42;
    vec2 v = vec2(c.y - 0.62 * k, c.z);
    c.y = 0.62 * k + v.x * cos(ang) - v.y * sin(ang);
    c.z = v.x * sin(ang) + v.y * cos(ang);
  } else if (abs(c.x) > 0.22 * k && c.y > 0.76 * k && c.y < 1.45 * k) {
    float ang = -side * sw * 0.33;
    vec2 v = vec2(c.y - 1.42 * k, c.z);
    c.y = 1.42 * k + v.x * cos(ang) - v.y * sin(ang);
    c.z = v.x * sin(ang) + v.y * cos(ang);
  }
  if (c.y < 0.95 * k) c.z += sin(stride * 6.28318 + c.y * 3.0) * 0.02 * amp * motion;
  c.y += abs(sw) * 0.022;
  float shimmer = 0.78 + 0.22 * sin(t * 2.4 + c.y * 9.0 + h.x * 6.0);
  O.center = c;
  O.rgba = vec4(mix(G.rgba.rgb, gold, tintK), G.rgba.a * alpha * shimmer * min(1.0, emerge));`;

/* the air: motes rising slowly, mist banks drifting */
const AIR = /* glsl */ `
  vec3 c = G.center;
  vec3 h = lmHash3(c * 1.91);
  vec3 pos = c;
  if (G.scales.x > 0.5) {
    pos.x = c.x + sin(t * 0.07 + h.x * 6.28) * 3.0 * motion;
  } else {
    pos.y = mod(c.y + t * (0.04 + 0.08 * h.x) * motion, 9.0);
    pos.x += sin(t * 0.3 + h.y * 6.28) * 0.4 * motion;
    pos.z += cos(t * 0.27 + h.z * 6.28) * 0.4 * motion;
  }
  O.center = pos;
  O.rgba = vec4(G.rgba.rgb, G.rgba.a * (0.6 + 0.4 * sin(t * 1.7 + h.z * 30.0)) * min(1.0, emerge));`;

function modifierFor(program: string, uniforms: Record<string, U>) {
  const inTypes: Record<string, unknown> = { gsplat: dyno.Gsplat };
  for (const [k, u] of Object.entries(uniforms)) inTypes[k] = (u as unknown as { type: string }).type;
  return dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
    const d = new dyno.Dyno({
      inTypes: inTypes as never,
      outTypes: { gsplat: dyno.Gsplat },
      globals: () => [dyno.unindent(HASH)],
      statements: ({ inputs, outputs }) => {
        const io = inputs as Record<string, unknown>;
        const G = String(io.gsplat);
        const O = String((outputs as Record<string, unknown>).gsplat);
        let body = program.replace(/\bG\./g, `${G}.`).replace(/\bO\./g, `${O}.`);
        for (const k of Object.keys(uniforms)) body = body.replace(new RegExp(`\\b${k}\\b`, "g"), String(io[k]));
        return dyno.unindentLines(`${O} = ${G};\n{\n${body}\n}`);
      },
    });
    const out = (d as unknown as { apply: (i: Record<string, unknown>) => { gsplat: unknown } }).apply({ gsplat, ...uniforms });
    return { gsplat: out.gsplat as never };
  });
}

async function pack(build: (sink: Sink) => void): Promise<{ splats: PackedSplats; count: number }> {
  let count = 0;
  const c = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color();
  const splats = new PackedSplats({
    construct: (ps) => {
      build({
        push(x, y, z, sx, sy, sz, qx, qy, qz, qw, a, r, g, b) {
          c.set(x, y, z);
          s.set(sx, sy, sz);
          q.set(qx, qy, qz, qw).normalize();
          col.r = r; col.g = g; col.b = b;
          ps.pushSplat(c, s, q, a, col);
          count++;
        },
      });
    },
  });
  await splats.initialized;
  return { splats, count };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function pathAt(pts: Vec[], u: number, out: THREE.Vector3) {
  const n = pts.length - 1;
  const f = Math.min(0.99999, Math.max(0, u)) * n;
  const i = Math.floor(f), k = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[Math.min(n, i + 1)], p3 = pts[Math.min(n, i + 2)];
  const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (-a + 3 * b - 3 * c + d) * k * k * k);
  return out.set(cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2]));
}

export async function startEngine(container: HTMLElement, manifest: Manifest, opts: EngineOptions): Promise<EngineHandle> {
  const progress = (label: string, f: number) => opts.onProgress?.(label, f);
  const aborted = () => opts.signal?.aborted === true;
  progress("Reading the scene", 0.02);

  const budget = opts.mobile ? 200_000 : 650_000;
  const compiled: Compiled = compileManifest(manifest, { budget });
  const photoMode = !!opts.photo;
  if (photoMode) {
    // a photographic memory is not built from the manifest's shapes: the visitor stands where the photographs were
    // taken and may walk a few metres among them (no walls: the matter is light, not stone)
    const [sx, sy, sz] = manifest.spawn;
    compiled.layers.length = 0;
    compiled.colliders.length = 0;
    compiled.walkable.length = 0;
    compiled.walkable.push({ cx: sx, cz: sz, hw: 5, hd: 5, yaw: 0, top: () => sy - 1.65 });
    for (const k of Object.keys(compiled.anchors)) delete compiled.anchors[k];
  }
  // photographic matter is the whole world here: a larger budget than built scenes (it is shared by up to nine views)
  const photoTotal = opts.mobile ? 520_000 : 1_300_000;
  const stations = new Set<string>(["0,0"]);
  let prevT = -1, prevEmerge = -1, prevEcho = -1;
  const disposedRef = { current: false };

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "default" });
  const maxDpr = Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.5 : 2);
  let dpr = opts.fixedDpr ?? (opts.mobile ? Math.min(1.1, maxDpr) : Math.min(1.5, maxDpr));
  renderer.setPixelRatio(dpr);
  renderer.setSize(container.clientWidth, container.clientHeight);
  /* the void's colour is given in sRGB: say so, or three lifts #080A0F into slate grey */
  const voidColor = new THREE.Color().setRGB(...compiled.background, THREE.SRGBColorSpace);
  renderer.setClearColor(voidColor, 1);
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.touchAction = "none";
  canvas.setAttribute("aria-label", `${manifest.title} — a world you can walk through`);
  canvas.tabIndex = 0;
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = voidColor;
  const camera = new THREE.PerspectiveCamera(opts.mobile ? 74 : 68, container.clientWidth / Math.max(1, container.clientHeight), 0.06, 500);
  const spark = new SparkRenderer({ renderer });
  scene.add(spark);

  const motionK = opts.reducedMotion ? 0.25 : 1;
  const T = dyno.dynoFloat(0);
  const EMERGE = dyno.dynoFloat(0);
  const MOTION = dyno.dynoFloat(motionK);
  const CAM = dyno.dynoVec3(new THREE.Vector3());
  const BG = dyno.dynoVec3(new THREE.Vector3(...compiled.background));
  const SPAWN = dyno.dynoVec3(new THREE.Vector3(...manifest.spawn));
  const pal = manifest.style.palette[1] ?? "#D9BA86";
  const GOLD = dyno.dynoVec3(new THREE.Vector3(parseInt(pal.slice(1, 3), 16) / 255, parseInt(pal.slice(3, 5), 16) / 255, parseInt(pal.slice(5, 7), 16) / 255));

  const meshes: SplatMesh[] = [];
  const packs: PackedSplats[] = [];
  let splatCount = 0;
  let echoOpacity = 1;
  const echoes: { k: F; base: number }[] = [];
  const figures: { mesh: SplatMesh; walk?: (typeof manifest.tracks)[number]; lag: number; origin: Vec; yaw: number; stride: F; alpha: F }[] = [];

  const disposeAll = () => {
    renderer.setAnimationLoop(null);
    for (const m of meshes) { scene.remove(m); m.dispose(); }
    for (const p of packs) p.dispose();
    scene.remove(spark);
    (spark as unknown as { dispose?: () => void }).dispose?.();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };

  const LABELS: Record<string, string> = {
    floor: "Laying the floors", wall: "Raising the walls", archway: "Turning the arches", column: "Setting the columns", dome: "Raising the dome",
    vault: "Closing the vaults", tower: "Raising the towers", bridge: "Spanning the bridges", garden: "Growing the gardens", figure: "Calling the figures",
    water: "Filling the water", canopy: "Stretching the canopies", stairs: "Cutting the steps", roof: "Setting the roofs", vessel: "Mooring the vessels",
    terrain: "Shaping the land", mountain: "Raising the mountains", moon: "Lighting the sky", tree: "Growing the trees", rock: "Setting the stones",
    fire: "Kindling the fire", tent: "Pitching the tents", pyramid: "Raising the pyramid", obelisk: "Raising the obelisks", house: "Building the houses", statue: "Carving the statue",
    form: "Composing the forms", being: "Calling the beings",
  };

  let lastYield = performance.now();
  for (const [i, layer] of compiled.layers.entries()) {
    if (aborted()) { disposeAll(); throw new DOMException("left", "AbortError"); }
    progress(LABELS[layer.kind] ?? "Raising the world", 0.05 + (0.85 * i) / compiled.layers.length);
    // let the page breathe only when building has held it for a while (one frame per layer made big scenes wait)
    if (performance.now() - lastYield > 24) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      lastYield = performance.now();
    }
    const { splats, count } = await pack(layer.build);
    packs.push(splats);

    if (layer.figure) {
      const walk = layer.tracks.find((t) => t.effect === "walk");
      const lags = walk ? [0, 0.6, 1.2] : [0];
      const obj = manifest.objects.find((o) => o.id === layer.id)!;
      for (const lag of lags) {
        const stride = dyno.dynoFloat(0), alpha = dyno.dynoFloat(lag ? 0.22 / (lag / 0.6) : 1);
        const mesh = new SplatMesh({ packedSplats: splats });
        mesh.objectModifier = modifierFor(FIGURE, { t: T, emerge: EMERGE, motion: MOTION, gold: GOLD, stride, alpha, amp: dyno.dynoFloat(walk ? 1 : 0.12), height: dyno.dynoFloat(layer.figure.height), tintK: dyno.dynoFloat(lag ? 0.5 : 0.05) });
        mesh.updateGenerator();
        scene.add(mesh);
        meshes.push(mesh);
        figures.push({ mesh, walk, lag, origin: layer.origin, yaw: (obj.yawDeg * Math.PI) / 180, stride, alpha });
        splatCount += count;
      }
      continue;
    }

    const mat = layer.tracks.find((t) => t.effect === "materialize");
    const sway = layer.tracks.find((t) => t.effect === "sway");
    const ripple = layer.tracks.find((t) => t.effect === "ripple");
    const win = sway ?? ripple;
    const mesh = new SplatMesh({ packedSplats: splats });
    mesh.objectModifier = modifierFor(MATTER, {
      t: T, emerge: EMERGE, motion: MOTION, cam: CAM, bg: BG, spawn: SPAWN,
      matS: dyno.dynoFloat(mat?.start ?? 0), matE: dyno.dynoFloat(mat?.end ?? 0), matK: dyno.dynoFloat(mat ? mat.strength : 0),
      swayK: dyno.dynoFloat(sway?.strength ?? 0), rippleK: dyno.dynoFloat(ripple?.strength ?? 0),
      trS: dyno.dynoFloat(win?.start ?? 0), trE: dyno.dynoFloat(win?.end ?? 1e6), baseY: dyno.dynoFloat(layer.origin[1]),
      // the sky carries its own light (no haze); far mountains keep a little of their shape through it
      hazeK: dyno.dynoFloat(layer.kind === "moon" ? 0 : layer.kind === "mountain" ? 0.55 : 1),
      floatK: dyno.dynoFloat(layer.tracks.find((t) => t.effect === "float")?.strength ?? 0),
      spinK: dyno.dynoFloat(layer.tracks.find((t) => t.effect === "spin")?.strength ?? 0),
      pulseK: dyno.dynoFloat(layer.tracks.find((t) => t.effect === "pulse")?.strength ?? 0),
      orig: dyno.dynoVec3(new THREE.Vector3(...layer.origin)),
    });
    mesh.updateGenerator();
    scene.add(mesh);
    meshes.push(mesh);
    splatCount += count;

    // an independent echo layer for each echo track
    for (const ec of layer.tracks.filter((t) => t.effect === "echo")) {
      const base = Math.min(1, ec.strength * (0.5 + manifest.style.echoIntensity * 2));
      const k = dyno.dynoFloat(base);
      const em = new SplatMesh({ packedSplats: splats });
      em.objectModifier = modifierFor(ECHO, { t: T, emerge: EMERGE, motion: MOTION, cam: CAM, gold: GOLD, echoK: k, trS: dyno.dynoFloat(ec.start), trE: dyno.dynoFloat(ec.end) });
      em.updateGenerator();
      scene.add(em);
      meshes.push(em);
      echoes.push({ k, base });
      splatCount += count;
    }
  }

  /* the photographs, lifted (their matter emerges from the visitor outward, like the built world's) */
  const addPhoto = async (view: PhotoView, i: number) => {
    const [ax, az] = view.at ?? [0, 0];
    const eye: Vec = [manifest.spawn[0] + ax, manifest.spawn[1], manifest.spawn[2] + az];
    // a new standing point: its own ground, and a path to it from the arrival (the matter is light: nothing blocks)
    const key = `${ax},${az}`;
    if (!stations.has(key)) {
      stations.add(key);
      const top = () => manifest.spawn[1] - 1.65;
      compiled.walkable.push({ cx: eye[0], cz: eye[2], hw: 5, hd: 5, yaw: 0, top });
      const L = Math.hypot(ax, az);
      compiled.walkable.push({ cx: manifest.spawn[0] + ax / 2, cz: manifest.spawn[2] + az / 2, hw: 2.2, hd: L / 2 + 1, yaw: Math.atan2(ax, az), top });
    }
    const share = view.weight ?? 0.1;
    const { splats, count } = await pack((sink) => liftView(view, { budget: Math.round(photoTotal * share), eye, seed: 7 + i * 131 }, sink.push));
    if (disposedRef.current) { splats.dispose(); return; }
    packs.push(splats);
    const mesh = new SplatMesh({ packedSplats: splats });
    mesh.objectModifier = modifierFor(MATTER, {
      t: T, emerge: EMERGE, motion: MOTION, cam: CAM, bg: BG, spawn: SPAWN,
      matS: dyno.dynoFloat(0), matE: dyno.dynoFloat(0), matK: dyno.dynoFloat(0), swayK: dyno.dynoFloat(0), rippleK: dyno.dynoFloat(0),
      trS: dyno.dynoFloat(0), trE: dyno.dynoFloat(1e6), baseY: dyno.dynoFloat(0), hazeK: dyno.dynoFloat(0.3),
      floatK: dyno.dynoFloat(0), spinK: dyno.dynoFloat(0), pulseK: dyno.dynoFloat(0), orig: dyno.dynoVec3(new THREE.Vector3(...manifest.spawn)),
    });
    mesh.updateGenerator();
    scene.add(mesh);
    meshes.push(mesh);
    // the temporal trail: the same matter drifting a little behind itself, faint (the echo slider governs it)
    const k = dyno.dynoFloat(0.3);
    const em = new SplatMesh({ packedSplats: splats });
    em.objectModifier = modifierFor(ECHO, { t: T, emerge: EMERGE, motion: MOTION, cam: CAM, gold: GOLD, echoK: k, trS: dyno.dynoFloat(0), trE: dyno.dynoFloat(1e6) });
    em.updateGenerator();
    scene.add(em);
    meshes.push(em);
    echoes.push({ k, base: 0.3 });
    splatCount += count * 2;
    prevT = -1; // regenerate on the next frame
  };
  if (opts.photo) {
    for (const [i, v] of opts.photo.views.entries()) {
      progress("Raising the photograph into space", 0.1 + (0.8 * i) / Math.max(1, opts.photo.views.length));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await addPhoto(v, i);
    }
  }

  progress("Letting the air in", 0.92);
  {
    const { splats, count } = await pack(compiled.atmosphere);
    packs.push(splats);
    const mesh = new SplatMesh({ packedSplats: splats });
    mesh.objectModifier = modifierFor(AIR, { t: T, emerge: EMERGE, motion: MOTION });
    mesh.updateGenerator();
    scene.add(mesh);
    meshes.push(mesh);
    splatCount += count;
  }
  if (aborted()) { disposeAll(); throw new DOMException("left", "AbortError"); }

  /* ---------- the visitor ---------- */

  const pos = new THREE.Vector3(...manifest.spawn);
  let feet = manifest.spawn[1] - 1.65;
  /* the first look: toward the heart of the scene (the mass of what was built), not into the void behind */
  const startYaw = photoMode ? 0 : (() => {
    let sx = 0, sz = 0, n = 0;
    for (const o of manifest.objects) {
      if (o.kind === "water" || o.kind === "figure" || o.kind === "terrain" || o.kind === "mountain" || o.kind === "moon" || o.kind === "tree" || o.kind === "rock") continue;
      const c = o.repeat?.count ?? 1;
      for (let i = 0; i < c; i++) { sx += o.position[0] + (o.repeat?.step[0] ?? 0) * i; sz += o.position[2] + (o.repeat?.step[2] ?? 0) * i; n++; }
    }
    const tx = n ? sx / n : pos.x, tz = n ? sz / n : pos.z - 10;
    return Math.hypot(tx - pos.x, tz - pos.z) > 0.5 ? Math.atan2(-(tx - pos.x), -(tz - pos.z)) : 0;
  })();
  let yaw = startYaw, pitch = 0.02;
  {
    const g = groundAt(compiled, pos.x, pos.z, feet);
    if (g === null || blocked(compiled, pos.x, pos.z, g)) {
      const p = compiled.tour[0] ?? manifest.spawn;
      pos.set(p[0], p[1], p[2]);
    }
    feet = groundAt(compiled, pos.x, pos.z, feet) ?? feet;
  }
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  let turnDir = 0;
  let journey = false;
  let lookTarget: THREE.Vector3 | null = null;

  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(k)) {
      if ((e.target as HTMLElement | null)?.closest("button") && k.startsWith("arrow")) return;
      if (e.type === "keydown") keys.add(k);
      else keys.delete(k);
      if (k.startsWith("arrow")) e.preventDefault();
      if (journey && e.type === "keydown" && k !== "shift") journey = false;
    }
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  const clearKeys = () => keys.clear();
  window.addEventListener("blur", clearKeys);

  let drag: { id: number; x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    lookTarget = null;
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const k = e.pointerType === "touch" ? 0.0045 : 0.0032;
    yaw -= (e.clientX - drag.x) * k;
    pitch = Math.max(-1.1, Math.min(1.1, pitch - (e.clientY - drag.y) * k));
    drag.x = e.clientX;
    drag.y = e.clientY;
    journey = false;
  };
  const onUp = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  /* ---------- the clock ---------- */

  const duration = compiled.duration;
  let t = 0, playing = true, speed = 1;
  let lost = false;

  /* ---------- the frame ---------- */

  let last = performance.now();
  let frames = 0, since = last, fps = 60, frameMs = 16, lastPost = 0, low = 0, high = 0;
  const tmp = new THREE.Vector3(), ahead = new THREE.Vector3(), dir = new THREE.Vector3(), scr = new THREE.Vector3();
  const frameCap = opts.mobile ? 1000 / 40 : 0;
  let lastDraw = 0;
  const snapshot = (): EngineState => ({ t, playing, speed, journey, fps: Math.round(fps), frameMs: +frameMs.toFixed(1), dpr: +dpr.toFixed(2), splats: splatCount, hotspots: [], lost });

  const onLost = (e: Event) => { e.preventDefault(); lost = true; opts.onState?.(snapshot()); };
  canvas.addEventListener("webglcontextlost", onLost);

  prevEmerge = -1; prevEcho = -1;
  const prevPos = new THREE.Vector3(Infinity, 0, 0);
  const frame = (now: number) => {
    if (lost) return;
    if (frameCap && now - lastDraw < frameCap - 1) return;
    lastDraw = now;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    if (playing) {
      t = Math.min(duration, Math.max(0, t + dt * speed));
      if ((t >= duration && speed > 0) || (t <= 0 && speed < 0)) playing = false;
    }
    T.value = t;
    EMERGE.value = smoothstep(0, 7, t) * 1.25;
    for (const e of echoes) e.k.value = e.base * echoOpacity;

    for (const f of figures) {
      const at = f.walk ? walkAt(f.walk, Math.max(0, t - f.lag)) : { x: f.origin[0], y: f.origin[1], z: f.origin[2], yaw: f.yaw + Math.sin(t * 0.13) * 0.6, stride: 0 };
      f.mesh.position.set(at.x, at.y, at.z);
      f.mesh.rotation.y = at.yaw;
      f.stride.value = at.stride;
      if (f.lag > 0) { f.alpha.value = (0.28 / (f.lag / 0.6)) * echoOpacity; f.mesh.visible = echoOpacity > 0.02; }
    }

    /* the visitor's body: the guided journey, or the visitor's own steps (independent of the scene clock) */
    if (journey && compiled.tour.length > 1) {
      const u = (now / 1000 / (compiled.tour.length * 6)) % 1;
      pathAt(compiled.tour, u, tmp);
      pathAt(compiled.tour, Math.min(0.9999, u + 0.012), ahead);
      pos.lerp(tmp, Math.min(1, dt * 1.8));
      dir.subVectors(ahead, pos);
      if (dir.lengthSq() > 1e-4) {
        let dy = Math.atan2(-dir.x, -dir.z) - yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        yaw += dy * Math.min(1, dt * 1.5);
        pitch += (0.03 - pitch) * Math.min(1, dt);
      }
      feet = pos.y - 1.65;
    } else {
      const fwd = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0) + stick.y;
      const strafe = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) + stick.x;
      yaw += ((keys.has("arrowleft") || keys.has("q") ? 1 : 0) - (keys.has("arrowright") || keys.has("e") ? 1 : 0) + turnDir) * dt * 1.6;
      const v = (keys.has("shift") ? 3.8 : 2.0) * dt;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const mx = pos.x + (fx * fwd + -fz * strafe) * v;
      const mz = pos.z + (fz * fwd + fx * strafe) * v;
      const can = (x: number, z: number) => {
        const g = groundAt(compiled, x, z, feet);
        return g !== null && !blocked(compiled, x, z, g) ? g : null;
      };
      if (fwd || strafe) {
        let g = can(mx, mz);
        if (g !== null) { pos.x = mx; pos.z = mz; }
        else if ((g = can(mx, pos.z)) !== null) pos.x = mx;
        else if ((g = can(pos.x, mz)) !== null) pos.z = mz;
        if (g !== null) feet += (g - feet) * Math.min(1, dt * 10);
      }
      pos.y += (feet + 1.65 - pos.y) * Math.min(1, dt * 8);
      if (lookTarget) {
        dir.subVectors(lookTarget, pos);
        let dy = Math.atan2(-dir.x, -dir.z) - yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        yaw += dy * Math.min(1, dt * 3);
        pitch += (Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) - pitch) * Math.min(1, dt * 3);
        if (Math.abs(dy) < 0.01) lookTarget = null;
      }
    }
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    (CAM.value as THREE.Vector3).copy(pos);
    /* the matter's programs read the clock, the emergence and the camera: when any of them moved, the meshes must be
       regenerated — the renderer does not notice a uniform change on its own (a scene without walking figures stayed
       frozen on its first, still-invisible frame). Nothing moved → nothing is regenerated (a paused, still view rests). */
    if (t !== prevT || EMERGE.value !== prevEmerge || echoOpacity !== prevEcho || pos.distanceToSquared(prevPos) > 1e-6) {
      for (const m of meshes) m.updateVersion();
      prevT = t; prevEmerge = EMERGE.value; prevEcho = echoOpacity; prevPos.copy(pos);
    }

    renderer.render(scene, camera);

    frames++;
    if (now - since > 1500) {
      fps = (frames * 1000) / (now - since);
      frameMs = 1000 / Math.max(0.1, fps);
      frames = 0;
      since = now;
      const target = opts.mobile ? 30 : 55;
      if (fps < target - 4) { low++; high = 0; } else if (fps > target + 8) { high++; low = 0; } else { low = 0; high = 0; }
      if (opts.fixedDpr) { low = 0; high = 0; }
      if (low >= 1 && dpr > 0.55) { dpr = Math.max(0.55, dpr - 0.15); renderer.setPixelRatio(dpr); renderer.setSize(container.clientWidth, container.clientHeight); low = 0; }
      if (high >= 3 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr + 0.1); renderer.setPixelRatio(dpr); renderer.setSize(container.clientWidth, container.clientHeight); high = 0; }
    }
    if (now - lastPost > 100) {
      lastPost = now;
      const w = container.clientWidth, h = container.clientHeight;
      const hotspots = manifest.hotspots.map((hs) => {
        const a = compiled.anchors[hs.objectId] ?? manifest.spawn;
        scr.set(a[0], a[1], a[2]);
        const d = scr.distanceTo(pos);
        scr.project(camera);
        const visible = scr.z < 1 && Math.abs(scr.x) < 1.05 && Math.abs(scr.y) < 1.05 && d < 60;
        return { objectId: hs.objectId, x: (scr.x * 0.5 + 0.5) * w, y: (-scr.y * 0.5 + 0.5) * h, visible, near: d < 12 };
      });
      opts.onState?.({ ...snapshot(), hotspots });
    }
  };

  progress("Opening the memory", 0.97);
  renderer.setAnimationLoop(frame);

  const resize = () => {
    camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let disposed = false;
  return {
    play: () => { if (t >= duration && speed > 0) t = 0; if (t <= 0 && speed < 0) t = duration; playing = true; },
    pause: () => { playing = false; },
    toggle: () => { if (!playing && t >= duration && speed > 0) t = 0; if (!playing && t <= 0 && speed < 0) t = duration; playing = !playing; },
    seek: (s) => { t = Math.min(duration, Math.max(0, s)); },
    setSpeed: (s) => { speed = s; },
    setEchoOpacity: (v) => { echoOpacity = Math.min(1, Math.max(0, v)); },
    setJourney: (on) => { journey = on; lookTarget = null; },
    addPhotoView: async (v) => { if (!disposed) await addPhoto(v, 1 + packs.length); },
    setStick: (x, y) => { stick.x = Math.max(-1, Math.min(1, x)); stick.y = Math.max(-1, Math.min(1, y)); if (x || y) journey = false; },
    turn: (d) => { turnDir = d; if (d) journey = false; },
    lookAt: (id) => { journey = false; const a = compiled.anchors[id]; if (a) lookTarget = new THREE.Vector3(...a); },
    resetView: () => {
      journey = false;
      lookTarget = null;
      pos.set(...manifest.spawn);
      feet = groundAt(compiled, pos.x, pos.z, manifest.spawn[1] - 1.65) ?? manifest.spawn[1] - 1.65;
      yaw = startYaw;
      pitch = 0.02;
    },
    placeAt: (x, z, y2, p2 = 0.02) => {
      const g = groundAt(compiled, x, z, feet + 10) ?? groundAt(compiled, x, z, 0);
      if (g === null || blocked(compiled, x, z, g)) return false;
      journey = false;
      lookTarget = null;
      feet = g;
      pos.set(x, g + 1.65, z);
      yaw = y2;
      pitch = p2;
      return true;
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      disposedRef.current = true;
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", clearKeys);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("webglcontextlost", onLost);
      disposeAll();
    },
  };
}
