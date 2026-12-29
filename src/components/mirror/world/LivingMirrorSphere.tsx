"use client";

/* THE LIVING MIRROR — a liquid-obsidian sphere drawn by one fragment shader (no 3D library, no model files, no HDRI): the surface is
   ray-marched, displaced by noise that the REAL audio levels drive, lit by a procedural chamber (violet dome, gold horizon, pillar glints)
   and finished with a thin-film iridescence at the rim. Idle = slow violet breathing; listening = cool cyan-amethyst ripples; speaking =
   warm gold. The canvas is transparent, so the chamber's own artwork stands behind it. If WebGL is unavailable the quiet still orb shows. */

import { useEffect, useRef, useState } from "react";
import type { SphereRead } from "./useMirrorLive";
import { perfLite } from "@/lib/perf-mode";

/** the window event that spins the Orb sideways (detail: -1 left, 1 right) */
export const ORB_SPIN_EVENT = "rm-orb-spin";

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uAudio; uniform float uListen; uniform float uSpeak; uniform vec2 uTilt; uniform float uDark; uniform float uSpin; uniform vec3 uScope; uniform float uScopeAmt; uniform float uFloat;

float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

/* the two turns are the same for every point of one picture: worked out once in main(), not at every step of every ray */
mat2 gTurn, gTip;

float energy(){ return 0.35 + uAudio.x * 0.9 + uAudio.y * 0.6; }

float map(vec3 p){
  vec3 q = p;
  q.xz = gTurn * q.xz;
  q.yz = gTip * q.yz;
  float t = uTime;
  float n1 = noise(q * 1.6 + vec3(0.0, t * 0.35, 0.0));
  float n2 = noise(q * 3.4 - vec3(t * 0.5, 0.0, t * 0.2));
  float d = (n1 - 0.5) * 0.16 * energy() + (n2 - 0.5) * 0.07 * (0.3 + uAudio.z * 1.4 + uSpeak * 0.6);
  d += sin(length(q.xy) * 9.0 - t * (2.0 + uListen * 3.0)) * 0.012 * (uListen + uSpeak * 0.7);
  d += 0.014 * sin(t * 0.9);
  return length(p) - (1.0 + d);
}

vec3 env(vec3 d){
  d.xz = rot(uTime * 0.04 + uSpin) * d.xz;
  /* THE VIOLET HALL (founder, 2026-12-12): the Orb mirrors the crystal hall around it — indigo below, lavender above, a pale
     light band at the horizon and prism glints — instead of the old deep night */
  /* the darker hall: deep night-violet below, a violet glow above */
  vec3 deep = mix(vec3(0.20, 0.20, 0.52), vec3(0.04, 0.03, 0.16), uDark);
  vec3 mid = mix(vec3(0.62, 0.55, 0.97), vec3(0.36, 0.22, 0.78), uDark);
  vec3 col = mix(deep, mid, smoothstep(-0.7, 0.8, d.y));
  vec3 gold = vec3(0.99, 0.88, 0.80);
  col += gold * exp(-pow((d.y + 0.1) * 5.0, 2.0)) * 0.38;
  float a = atan(d.x, d.z);
  col += vec3(0.72, 0.65, 1.0) * smoothstep(0.86, 1.0, sin(a * 5.0 + 0.6)) * smoothstep(-0.3, 0.5, d.y) * 0.45;
  col += vec3(1.0, 0.93, 0.8) * pow(max(d.y, 0.0), 6.0) * 0.9;
  return col;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  uv.y -= uFloat;
  gTurn = rot(uTilt.x * 0.6 + uTime * 0.05 + uSpin);
  gTip = rot(uTilt.y * 0.4);
  vec3 ro = vec3(0.0, 0.0, 3.4);
  vec3 rd = normalize(vec3(uv, -1.25));
  vec3 violet = vec3(0.65, 0.55, 0.98);
  vec3 cyan = vec3(0.45, 0.85, 0.95);
  vec3 gold = vec3(0.96, 0.82, 0.54);
  vec3 tint = mix(violet, cyan, uListen);
  tint = mix(tint, gold, uSpeak);
  /* THE ORB WEARS THE CHOSEN MIRROR'S COLOUR (founder, 2026-12-20): a focused Mirror's light colours its glow and its glass */
  tint = mix(tint, uScope, uScopeAmt * 0.85);
  float en = energy();

  /* the halo stands outside the glass, drawn from the ray's closest approach to the centre */
  float dr = length(cross(ro, rd));
  float halo = exp(-max(dr - 1.0, 0.0) * 4.2) * (0.16 + 0.34 * en) * (1.0 - smoothstep(1.0, 1.3, dr));

  float t = 0.0, minD = 10.0; bool hit = false; vec3 p = ro;
  float b = dot(ro, rd); /* the glass never swells past this shell: a ray outside it is not walked, one inside stops where it leaves */
  float shell = 1.05 + 0.10 * en + 0.035 * (0.3 + uAudio.z * 1.4 + uSpeak * 0.6);
  float c = dot(ro, ro) - shell * shell; float h = b * b - c;
  if (h > 0.0) {
    t = -b - sqrt(h);
    float far = -b + sqrt(h);
    for (int i = 0; i < STEPS; i++) {
      p = ro + rd * t;
      float d = map(p);
      minD = min(minD, d);
      if (d < 0.002) { hit = true; break; }
      t += d * 0.8;
      if (t > far) break;
    }
  }

  vec3 col = vec3(0.0); float cov = 0.0;
  if (hit) {
    vec2 k = vec2(1.0, -1.0); float e = 0.0015;
    vec3 n = normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
    vec3 v = -rd;
    float ndv = max(dot(n, v), 0.0);
    float fr = pow(1.0 - ndv, 3.0);
    vec3 r = reflect(rd, n);
    vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + fr * 1.3 + n.y * 0.3 + uTime * 0.03));
    col = env(r) * (0.55 + 0.65 * fr);
    col = mix(col, col * irid * 1.7, 0.22 + 0.42 * fr);
    col += tint * (0.10 + 0.5 * fr) * (0.6 + en);
    col += tint * pow(ndv, 2.0) * 0.16 * (0.5 + en);
    vec3 L = normalize(vec3(-0.5, 0.8, 0.6));
    col += pow(max(dot(r, L), 0.0), 90.0) * 1.2 * vec3(1.0, 0.96, 0.9);
    /* the glass itself takes the colour too, keeping its own light and dark (luminance carried into the chosen hue) */
    float lum = dot(col, vec3(0.30, 0.55, 0.15));
    col = mix(col, uScope * (0.30 + lum * 1.45) + col * 0.15, uScopeAmt * 0.72);
    col = col / (1.0 + col * 0.35);
    cov = 1.0;
  } else if (minD < 0.012) {
    col = tint * 0.55 + vec3(0.30, 0.26, 0.55);
    cov = 1.0 - smoothstep(0.0, 0.012, minD);
  }

  vec3 haloCol = tint * halo;
  vec3 pm = col * cov + haloCol * (1.0 - cov);
  float a = clamp(cov + halo * (1.0 - cov), 0.0, 1.0);
  gl_FragColor = vec4(pm / max(a, 0.0001), a);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/** "#rrggbb" → 0..1 rgb, or null */
function hexRgb(hex: string | null | undefined): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function LivingMirrorSphere({ read, className, dark = false, color = null }: { read: () => SphereRead; className?: string; dark?: boolean; /** the chosen Mirror's colour (hex); null = the central Mirror's own violet */ color?: string | null }) {
  const colorRef = useRef(hexRgb(color));
  useEffect(() => {
    colorRef.current = hexRgb(color);
  }, [color]);
  const darkRef = useRef(dark ? 1 : 0);
  darkRef.current = dark ? 1 : 0;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readRef = useRef(read);
  readRef.current = read;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null;
    if (!gl) { setFailed(true); return; }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    /* phones march fewer steps through the glass: the same Orb, less heat */
    const coarseNow = window.matchMedia("(pointer: coarse)").matches;
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG.replace("precision highp float;", `precision highp float;\n#define STEPS ${coarseNow || perfLite() ? 40 : 56}`));
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) { setFailed(true); return; }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFailed(true); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = U("uRes"), uTime = U("uTime"), uAudio = U("uAudio"), uListen = U("uListen"), uSpeak = U("uSpeak"), uTilt = U("uTilt"), uDark = U("uDark"), uSpin = U("uSpin"), uScope = U("uScope"), uScopeAmt = U("uScopeAmt"), uFloat = U("uFloat");
    const scope = { r: 0.65, g: 0.55, b: 0.98, amt: 0 };
    let darkNow = darkRef.current;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let raf = 0, timer = 0, alive = true, visible = true;
    let w = 0, h = 0;
    /* THE ORB YIELDS TO THE TOUCH (founder, 2026-12-28: freezes and slow taps): where frames come late it draws fewer pixels and, at the
       last step, fewer frames. Measured on the device itself, only while the orb is moving. */
    let ease = 0, late = 0, seen = 0;
    const EASE = [1, 0.75, 0.55];
    const size = () => {
      /* phones draw at a gentler resolution even in Full: the shader runs per pixel, and heat follows pixels (founder, 2026-12-13) */
      const dpr = Math.min(window.devicePixelRatio || 1, perfLite() || coarse ? 1 : 1.5);
      const r = canvas.getBoundingClientRect();
      w = Math.max(2, Math.round(r.width * dpr * EASE[ease]));
      h = Math.max(2, Math.round(r.height * dpr * EASE[ease]));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
    };
    size();
    /* THE CLOCK BETWEEN TWO PICTURES (founder, 2026-12-29: battery and heat) — the loop used to wake the whole page 60 times a second to
       draw 10 pictures. Now it sleeps on a timer until the next picture is due and asks the screen for that one frame only. */
    const next = (wait: number) => {
      if (raf || timer || !alive) return;
      if (wait < 20) raf = requestAnimationFrame(tick);
      else timer = window.setTimeout(() => { timer = 0; if (alive && !raf) raf = requestAnimationFrame(tick); }, wait - 10);
    };
    /* A HALL NOBODY TOUCHES GROWS STILL: after a quiet minute the last picture stays and nothing is drawn. A touch, a key, a voice, an
       answer or a new colour wakes the Orb (the quiet watch only reads a few numbers, four times a second, and paints nothing). */
    const STILL_AFTER = 60_000;
    let stirredAt = performance.now();
    let still = false;
    const stir = () => {
      stirredAt = performance.now();
      if (!still) return;
      still = false;
      window.clearTimeout(timer);
      timer = 0;
      wake();
    };
    const STIRS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
    for (const e of STIRS) window.addEventListener(e, stir, { passive: true });
    /* a new size empties the canvas: it is painted again at once */
    const ro = new ResizeObserver(() => { size(); stir(); });
    ro.observe(canvas);
    /* out of sight or a hidden tab: the loop stops altogether (no 60-a-second wake-ups for nothing) and returns on sight */
    const wake = () => { if (alive && !raf && !timer && visible && !document.hidden) raf = requestAnimationFrame(tick); };
    const back = () => { stir(); wake(); };
    const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; back(); });
    document.addEventListener("visibilitychange", back);
    io.observe(canvas);

    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    /* THE ORB TURNS SIDEWAYS (founder): a swipe spins the sphere around its own vertical axis — left or right, never over the top */
    const spin = { v: 0, from: 0, to: 0, at: 0 };
    const onSpin = (e: Event) => {
      const dir = (e as CustomEvent<number>).detail === -1 ? -1 : 1;
      spin.from = spin.v;
      spin.to = spin.v + dir * Math.PI * 2;
      spin.at = performance.now();
      stir();
      if (timer) { window.clearTimeout(timer); timer = 0; wake(); }
    };
    window.addEventListener(ORB_SPIN_EVENT, onSpin);
    const onMove = (e: PointerEvent) => {
      tilt.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      tilt.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });

    const s = { low: 0, mid: 0, high: 0, listen: 0, speak: 0 };
    const t0 = performance.now();
    /* THE ORB RESTS WHEN NOTHING MOVES (founder, 2026-12-13 — phones were heating): while it speaks, listens, turns or follows a
       finger it draws smoothly (light visuals and phones 30 fps, desktops full speed) */
    /* never past 60 a second, even on 120/144 Hz screens — the eye sees no more on a breathing orb, the battery does (audit 2026-12-16) */
    const activeGap = perfLite() || coarse ? 1000 / 30 : 1000 / 60;
    /* at rest the Orb breathes at 10 frames a second (phones were warm at 15 — founder, 2026-12-20) */
    const restGap = 1000 / 10;
    const floats = !reduce && !coarse && !perfLite();
    let last = 0;
    const watch = () => {
      timer = window.setTimeout(() => {
        timer = 0;
        if (!alive || !still || document.hidden || !visible) return;
        const a = readRef.current();
        if (a.mode !== "idle" || a.low + a.mid + a.high > 0.02 || !!colorRef.current !== scope.amt > 0.5 || Math.abs(darkRef.current - darkNow) > 0.01) stir();
        else watch();
      }, 250);
    };
    const tick = (now: number) => {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const a = readRef.current();
      const moving =
        a.low + a.mid + a.high > 0.02 || s.low + s.mid + s.high > 0.02 || s.listen > 0.02 || s.speak > 0.02 || a.mode !== "idle" ||
        spin.v !== spin.to || Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > 0.004 ||
        Math.abs((colorRef.current ? 1 : 0) - scope.amt) > 0.01 || Math.abs(darkRef.current - darkNow) > 0.01;
      if (moving) stirredAt = now;
      else if (now - stirredAt > STILL_AFTER) {
        still = true;
        watch();
        return;
      }
      const gap = moving ? (ease === 2 ? Math.max(activeGap, 1000 / 20) : activeGap) : restGap;
      /* a frame that comes a hair early still counts: a strict comparison skipped every second one and the Orb moved in jerks */
      if (now - last < gap - 5) { next(gap - (now - last)); return; }
      const step = now - last;
      last = now;
      next(gap);
      if (moving && step < 1000 && ease < 2) {
        seen += 1;
        if (step > gap + 20) late += 1;
        if (seen >= 45) {
          if (late > 22) { ease += 1; size(); }
          seen = 0;
          late = 0;
        }
      }
      const k = (cur: number, tgt: number) => cur + (tgt - cur) * (tgt > cur ? 0.35 : 0.08);
      const amp = reduce ? 0.25 : 1;
      s.low = k(s.low, a.low * amp); s.mid = k(s.mid, a.mid * amp); s.high = k(s.high, a.high * amp);
      s.listen += ((a.mode === "listening" ? 1 : 0) - s.listen) * 0.06;
      s.speak += ((a.mode === "speaking" ? 1 : 0) - s.speak) * 0.06;
      tilt.x += (tilt.tx - tilt.x) * 0.05; tilt.y += (tilt.ty - tilt.y) * 0.05;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, ((performance.now() - t0) / 1000) * (reduce ? 0.4 : 1));
      gl.uniform3f(uAudio, s.low, s.mid, s.high);
      gl.uniform1f(uListen, s.listen);
      gl.uniform1f(uSpeak, s.speak);
      gl.uniform2f(uTilt, tilt.x, tilt.y);
      if (spin.v !== spin.to) {
        const p = Math.min(1, (performance.now() - spin.at) / (reduce ? 300 : 1100));
        const ease = 1 - Math.pow(1 - p, 3);
        spin.v = p >= 1 ? spin.to : spin.from + (spin.to - spin.from) * ease;
      }
      gl.uniform1f(uSpin, spin.v);
      darkNow += (darkRef.current - darkNow) * 0.08; // the hall's change of light passes over the orb softly
      gl.uniform1f(uDark, darkNow);
      /* the chosen colour flows in (and back out to the central Mirror's violet) over about a second */
      const want = colorRef.current;
      if (want) { scope.r += (want[0] - scope.r) * 0.12; scope.g += (want[1] - scope.g) * 0.12; scope.b += (want[2] - scope.b) * 0.12; }
      scope.amt += ((want ? 1 : 0) - scope.amt) * 0.08;
      gl.uniform3f(uScope, scope.r, scope.g, scope.b);
      gl.uniform1f(uScopeAmt, scope.amt);
      /* the slow rise and fall (it was a page animation that kept the whole screen moving at 60 a second): only in the full visuals */
      gl.uniform1f(uFloat, floats ? (0.5 - 0.5 * Math.cos(((performance.now() - t0) / 6000) * Math.PI * 2)) * (7 / Math.max(120, canvas.clientHeight)) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(tick);
    const lost = (e: Event) => { e.preventDefault(); setFailed(true); };
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      for (const e of STIRS) window.removeEventListener(e, stir);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener(ORB_SPIN_EVENT, onSpin);
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  if (failed) {
    return (
      <div className={className} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/crystal-world/ui/mirror/idle.webp" alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </div>
    );
  }
  return <canvas ref={canvasRef} className={className} aria-hidden="true" data-testid="living-mirror-sphere" />;
}
