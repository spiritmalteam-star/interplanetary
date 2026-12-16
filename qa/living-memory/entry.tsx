import { createRoot } from "react-dom/client";
import { LivingTimeline } from "@/components/mirror/timelines/LivingTimeline";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";
import type { LivingScene } from "@/lib/timelines/manifest";
const q = new URLSearchParams(location.search);
const key = (q.get("scene") ?? "harbor") as keyof typeof SAMPLE_SCENES;
const dpr = q.get("dpr") ? Number(q.get("dpr")) : undefined;
const planName = q.get("plan");
const photoName = q.get("photo");
/* a stand-in depth for local tests only (the real model runs on the visitor's device): a corridor receding to a vanishing point */
const corridor = async (_src: string, w: number, h: number) => {
  const W = 256, H = Math.round((256 * h) / w), data = new Float32Array(W * H);
  const vx = Number(q.get("vx") ?? 0.55), vy = Number(q.get("vy") ?? 0.42);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    data[y * W + x] = Math.min(1, Math.max(Math.abs(u - vx) * 1.7, (v - vy) * 1.9, (vy - v) * 1.1)) ** 1.2;
  }
  return { data, width: W, height: H };
};
const scene: Promise<LivingScene> = photoName
  ? Promise.resolve({ ...SAMPLE_SCENES.harbor, origin: "composed", note: undefined, photo: { shots: [{ src: `photos/${photoName}.jpg`, yaw: 0, hfov: 1.15 }] }, manifest: { ...SAMPLE_SCENES.harbor.manifest, title: "A street at night (local test photograph)", spawn: [0, 1.65, 0] as [number, number, number] } })
  : planName ? fetch(`plans/${planName}.json`).then((r) => r.json()) : Promise.resolve(SAMPLE_SCENES[key]);
void scene.then((s) => createRoot(document.getElementById("root")!).render(
  <LivingTimeline
    scene={s}
    onClose={() => { document.title = "closed"; }}
    onAsk={async (question, about) => `(test) M.E would answer: ${question} — about ${about}`}
    debug={{ fixedDpr: dpr, ...(photoName ? { depth: corridor } : {}), onEngine: (h) => { (window as unknown as { __lm: unknown }).__lm = h; } }}
  />
));
