import { useState } from "react";
import { createRoot } from "react-dom/client";
import { LivingTimeline } from "@/components/mirror/timelines/LivingTimeline";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";
function App() {
  const [open, setOpen] = useState(false);
  (window as unknown as { __open: (v: boolean) => void }).__open = setOpen;
  return open ? <LivingTimeline scene={SAMPLE_SCENES.harbor} onClose={() => setOpen(false)} /> : <p id="closed">closed</p>;
}
createRoot(document.getElementById("root")!).render(<App />);
