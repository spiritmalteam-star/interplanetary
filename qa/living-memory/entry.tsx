import { createRoot } from "react-dom/client";
import { LivingTimeline } from "@/components/mirror/timelines/LivingTimeline";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";
const q = new URLSearchParams(location.search);
const key = (q.get("scene") ?? "harbor") as keyof typeof SAMPLE_SCENES;
const dpr = q.get("dpr") ? Number(q.get("dpr")) : undefined;
createRoot(document.getElementById("root")!).render(
  <LivingTimeline
    scene={SAMPLE_SCENES[key]}
    onClose={() => { document.title = "closed"; }}
    onAsk={async (question, about) => `(test) M.E would answer: ${question} — about ${about}`}
    debug={{ fixedDpr: dpr, onEngine: (h) => { (window as unknown as { __lm: unknown }).__lm = h; } }}
  />
);
