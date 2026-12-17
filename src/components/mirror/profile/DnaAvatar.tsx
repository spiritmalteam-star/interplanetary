"use client";

/* THE DNA OF THE WALK — the profile's living image (founder, 2026-12-17).
   A slowly turning double helix drawn from the visitor's own walk with the Mirror (counted on their device only, never a word):
   - every stage of the walk lengthens it (more twists, more base pairs) and brightens it;
   - every Mirror they explored adds its own colour to the rungs;
   - sparks circle it as the exploration widens.
   So the image measures their evolution and changes as they go deeper. Three.js is loaded only when it is shown; it sleeps
   off screen and in a hidden tab, and the light visuals draw one still frame. */

import { useEffect, useRef } from "react";
import type { Dna } from "@/lib/orb/evolution";
import { MINI_BY_KEY, isMiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import { usePerfMode } from "@/lib/perf-mode";

const BASE_A = "#9fe8ff";
const BASE_B = "#d9c6ff";
const MIRROR = "#f5e9ff";

/** the colours of the rungs: one for each Mirror explored (most visited first), the house's own light before any */
export function dnaPalette(dna: Dna): string[] {
  const cols = dna.explored.map((k) => (k === "mirror" ? MIRROR : isMiniMirrorKey(k) ? MINI_BY_KEY[k].accent : null)).filter((c): c is string => !!c);
  return cols.length ? cols : [MIRROR, BASE_B];
}

export function DnaAvatar({ dna, size = 64, label }: { dna: Dna; size?: number; label?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const lite = usePerfMode((s) => s.lite);
  const key = `${dna.stage}|${dna.twists}|${dna.pairs}|${Math.round(dna.glow * 20)}|${dna.sparks}|${dna.explored.join(",")}|${size}|${lite}`;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let alive = true;
    let cleanup = () => {};
    void import("three").then((THREE) => {
      if (!alive) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        el.dataset.fallback = "true"; // no WebGL: the CSS helix below stands in
        return;
      }
      renderer.setPixelRatio(dpr);
      renderer.setSize(size, size);
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      camera.position.set(0, 0, 9.5);
      const group = new THREE.Group();
      group.rotation.z = 0.42;
      scene.add(group);

      const palette = dnaPalette(dna).map((c) => new THREE.Color(c));
      const height = 4.6;
      const radius = 0.92;
      const total = dna.twists * dna.pairs;
      /* the base pairs never crowd: their size follows the spacing along the helix */
      const spacing = height / Math.max(1, total - 1);
      const sphere = new THREE.SphereGeometry(Math.min(0.17, Math.max(0.07, spacing * 0.6)), 14, 10);
      const matA = new THREE.MeshBasicMaterial({ color: new THREE.Color(BASE_A) });
      const matB = new THREE.MeshBasicMaterial({ color: new THREE.Color(BASE_B) });
      const strandA = new THREE.InstancedMesh(sphere, matA, total);
      const strandB = new THREE.InstancedMesh(sphere, matB, total);
      const rung = new THREE.CylinderGeometry(0.045, 0.045, 1, 6);
      const rungMat = new THREE.MeshBasicMaterial({ vertexColors: false, transparent: true, opacity: 0.55 + dna.glow * 0.4 });
      const rungs = new THREE.InstancedMesh(rung, rungMat, total);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < total; i++) {
        const f = i / Math.max(1, total - 1);
        const a = f * dna.twists * Math.PI * 2;
        const y = (f - 0.5) * height;
        const pa = new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
        const pb = new THREE.Vector3(Math.cos(a + Math.PI) * radius, y, Math.sin(a + Math.PI) * radius);
        m.makeTranslation(pa.x, pa.y, pa.z);
        strandA.setMatrixAt(i, m);
        m.makeTranslation(pb.x, pb.y, pb.z);
        strandB.setMatrixAt(i, m);
        const dir = pb.clone().sub(pa);
        q.setFromUnitVectors(up, dir.clone().normalize());
        m.compose(pa.clone().add(pb).multiplyScalar(0.5), q, new THREE.Vector3(1, dir.length(), 1));
        rungs.setMatrixAt(i, m);
        rungs.setColorAt(i, palette[i % palette.length]);
      }
      group.add(strandA, strandB, rungs);

      /* the sparks: the wider the exploration, the more lights circle the helix */
      const sparkGeo = new THREE.BufferGeometry();
      const n = Math.max(0, dna.sparks);
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * Math.PI * 2;
        pos[i * 3] = Math.cos(a) * 1.8;
        pos[i * 3 + 1] = Math.sin(i * 2.3) * 2.0;
        pos[i * 3 + 2] = Math.sin(a) * 1.8;
      }
      sparkGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: palette[0], size: 0.12, transparent: true, opacity: 0.85 }));
      scene.add(sparks);

      let raf = 0;
      let last = 0;
      let visible = true;
      const t0 = performance.now();
      const draw = (now: number) => {
        const t = (now - t0) / 1000;
        group.rotation.y = t * 0.55;
        sparks.rotation.y = -t * 0.25;
        const pulse = 0.85 + Math.sin(t * 1.6) * 0.15 * dna.glow;
        rungMat.opacity = Math.min(1, (0.5 + dna.glow * 0.4) * pulse);
        renderer.render(scene, camera);
      };
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (!visible || document.hidden) return;
        if (now - last < 33) return; // about 30 frames a second is plenty for a small portrait
        last = now;
        draw(now);
      };
      if (lite) draw(t0 + 1200);
      else raf = requestAnimationFrame(loop);
      const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((es) => (visible = es.some((e) => e.isIntersecting))) : null;
      io?.observe(el);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io?.disconnect();
        [sphere, rung, sparkGeo].forEach((g) => g.dispose());
        [matA, matB, rungMat].forEach((x) => x.dispose());
        (sparks.material as InstanceType<typeof THREE.Material>).dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });
    return () => {
      alive = false;
      cleanup();
    };
    // the helix is rebuilt only when the walk's shape changes (the key), never on every render
  }, [key]);

  const colors = dnaPalette(dna);
  return (
    <div
      ref={host}
      className="dna"
      style={{ width: size, height: size, ["--dna-a" as string]: colors[0], ["--dna-b" as string]: colors[1] ?? BASE_B }}
      role="img"
      aria-label={label}
      data-testid="dna-avatar"
    />
  );
}
