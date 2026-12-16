import { createRoot } from "react-dom/client";
import { LivingTimeline } from "@/components/mirror/timelines/LivingTimeline";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";
import type { LivingScene } from "@/lib/timelines/manifest";
const q = new URLSearchParams(location.search);
const key = (q.get("scene") ?? "harbor") as keyof typeof SAMPLE_SCENES;
const dpr = q.get("dpr") ? Number(q.get("dpr")) : undefined;
const planName = q.get("plan");
const scene: Promise<LivingScene> = planName ? fetch(`plans/${planName}.json`).then((r) => r.json()) : Promise.resolve(SAMPLE_SCENES[key]);
void scene.then((s) => createRoot(document.getElementById("root")!).render(
  <LivingTimeline
    scene={s}
    onClose={() => { document.title = "closed"; }}
    onAsk={async (question, about) => `(test) M.E would answer: ${question} — about ${about}`}
    debug={{ fixedDpr: dpr, onEngine: (h) => { (window as unknown as { __lm: unknown }).__lm = h; } }}
  />
));
