"use client";

/* THE MERCURY ROOM — the whole chamber is one slow liquid-metal surface: domain-warped ridged noise read as a height field, lit by the same
   procedural chamber as the sphere (violet dome, gold horizon) and kept dark enough for words to stand on it. The surface ripples outward
   from the sphere with the REAL audio levels (cyan-violet while you speak, warm gold while the Mirror answers). It renders at reduced
   resolution (liquid is soft) and rests when hidden or off-screen; if WebGL is unavailable the chamber's painted backdrop stays. */

import { useEffect, useRef, useState } from "react";
import type { SphereRead } from "./useMirrorLive";

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uAudio; uniform float uListen; uniform float uSpeak; uniform vec2 uPtr; uniform vec2 uCenter;

float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }

vec3 env(vec3 d){
  vec3 deep = vec3(0.02, 0.012, 0.06);
  vec3 mid = vec3(0.14, 0.08, 0.30);
  vec3 col = mix(deep, mid, smoothstep(-0.5, 0.9, d.y));
  col += vec3(0.96, 0.82, 0.54) * exp(-pow((d.y + 0.05) * 4.0, 2.0)) * 0.5;
  col += vec3(0.7, 0.62, 1.0) * pow(max(d.y, 0.0), 5.0) * 0.7;
  return col;
}

void main(){
  vec2 q = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = (q - 0.5) * vec2(asp, 1.0) * 2.2;
  float t = uTime * 0.07;
  float en = 0.3 + uAudio.x * 0.9 + uAudio.y * 0.6;

  /* ripples travel outward from the sphere */
  vec2 c = (uCenter - 0.5) * vec2(asp, 1.0) * 2.2;
  float dist = length(p - c);
  float live = uListen + uSpeak;
  float ring = sin(dist * 7.0 - uTime * (1.6 + uListen * 2.4 + uSpeak * 1.2)) * exp(-dist * 0.9) * (0.05 + 0.5 * en) * live;

  vec2 w = vec2(fbm(p * 0.9 + vec2(t, -t * 0.7)), fbm(p * 0.9 + vec2(5.2 - t * 0.6, 1.3 + t)));
  vec2 pw = p + (w - 0.5) * (1.1 + 0.4 * en) + (uPtr - 0.5) * 0.25;
  float e = 0.02;
  float f0 = fbm(pw * 0.8 + t), fx = fbm((pw + vec2(e, 0.0)) * 0.8 + t), fy = fbm((pw + vec2(0.0, e)) * 0.8 + t);
  float h0 = mix(f0, 1.0 - abs(2.0 * f0 - 1.0), 0.3) + ring;
  float hx = mix(fx, 1.0 - abs(2.0 * fx - 1.0), 0.3) + ring;
  float hy = mix(fy, 1.0 - abs(2.0 * fy - 1.0), 0.3) + ring;
  vec3 n = normalize(vec3((h0 - hx) / e * 0.16, (h0 - hy) / e * 0.16, 1.0));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  vec3 tint = mix(vec3(0.65, 0.55, 0.98), vec3(0.45, 0.85, 0.95), uListen);
  tint = mix(tint, vec3(0.96, 0.82, 0.54), uSpeak);
  float fr = pow(1.0 - n.z, 1.6);
  vec3 col = env(r) * (0.5 + 0.9 * fr);
  col += tint * fr * 0.35 * (0.4 + en);
  col += pow(max(dot(r, normalize(vec3(-0.4, 0.7, 0.55))), 0.0), 60.0) * 0.35;
  /* keep words readable: darken toward the edges and lift gently around the sphere */
  float vig = smoothstep(1.35, 0.25, length((q - 0.5) * vec2(asp, 1.0)));
  col *= 0.42 + 0.5 * vig;
  col += tint * 0.06 * exp(-dist * 1.4) * (0.4 + en);
  col = col / (1.0 + col * 0.4);
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
  return s;
}

export function MercuryField({ read, centerRef, className }: { read: () => SphereRead; centerRef?: React.RefObject<HTMLElement | null>; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readRef = useRef(read);
  readRef.current = read;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "default" }) as WebGLRenderingContext | null;
    if (!gl) { setFailed(true); return; }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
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
    const uRes = U("uRes"), uTime = U("uTime"), uAudio = U("uAudio"), uListen = U("uListen"), uSpeak = U("uSpeak"), uPtr = U("uPtr"), uCenter = U("uCenter");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, alive = true, visible = true, w = 2, h = 2;
    /* liquid is soft: a fraction of the screen's pixels is enough, and kinder to phones */
    const size = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.5;
      const r = canvas.getBoundingClientRect();
      w = Math.max(2, Math.round(r.width * scale));
      h = Math.max(2, Math.round(r.height * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; });
    io.observe(canvas);
    const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const onMove = (e: PointerEvent) => { ptr.tx = e.clientX / window.innerWidth; ptr.ty = 1 - e.clientY / window.innerHeight; };
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });

    const s = { low: 0, mid: 0, high: 0, listen: 0, speak: 0 };
    const t0 = performance.now();
    const tick = () => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      const a = readRef.current();
      const k = (cur: number, tgt: number) => cur + (tgt - cur) * (tgt > cur ? 0.3 : 0.07);
      const amp = reduce ? 0.2 : 1;
      s.low = k(s.low, a.low * amp); s.mid = k(s.mid, a.mid * amp); s.high = k(s.high, a.high * amp);
      s.listen += ((a.mode === "listening" ? 1 : 0) - s.listen) * 0.05;
      s.speak += ((a.mode === "speaking" ? 1 : 0) - s.speak) * 0.05;
      ptr.x += (ptr.tx - ptr.x) * 0.04; ptr.y += (ptr.ty - ptr.y) * 0.04;
      /* the ripples start at the sphere's own centre */
      let cx = 0.5, cy = 0.55;
      const el = centerRef?.current;
      if (el) {
        const rr = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
        if (cr.width > 0 && cr.height > 0) { cx = (rr.left + rr.width / 2 - cr.left) / cr.width; cy = 1 - (rr.top + rr.height / 2 - cr.top) / cr.height; }
      }
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, ((performance.now() - t0) / 1000) * (reduce ? 0.35 : 1));
      gl.uniform3f(uAudio, s.low, s.mid, s.high);
      gl.uniform1f(uListen, s.listen);
      gl.uniform1f(uSpeak, s.speak);
      gl.uniform2f(uPtr, ptr.x, ptr.y);
      gl.uniform2f(uCenter, cx, cy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(tick);
    const lost = (e: Event) => { e.preventDefault(); setFailed(true); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [centerRef]);

  if (failed) return null;
  return <canvas ref={canvasRef} className={className} aria-hidden="true" data-testid="mercury-field" />;
}
