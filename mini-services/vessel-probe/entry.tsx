/* THE VESSEL PROBE ENTRY — exercises the reconciled engine in the
   real browser: twelve instruments, persistent state, the touch queue,
   and the streaming display law. Vanilla mount, no Next involved. */

import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { VesselRenderer } from "@/components/vessel/VesselRenderer";
import {
  extractVessel,
  elideFormingFence,
  renderTouchLines,
  type VesselEvent,
  type VesselSpec,
} from "@/lib/vessel/spec";
import {
  countPendingTouches,
  drainVesselTouches,
  queueVesselTouch,
} from "@/lib/vessel/state";

/* bun resolves the tsconfig paths via the "paths" in tsconfig.json —
   when it does not, the bundle fails loudly and we fix the mapping. */

const SPECS: VesselSpec[] = [
  { kind: "slider", title: "One dial", items: [{ id: "s1", label: "Depth", min: 0, max: 100, step: 1, value: 40, unit: "Hz" }] },
  { kind: "actions", title: "Contextual hands", items: [
    { id: "a1", label: "Unfold the mechanism", prompt: "Unfold the mechanism", manner: "explore" },
    { id: "a2", label: "Enter the possibility", prompt: "Enter the possibility", manner: "create" },
  ] },
  { kind: "expandable", title: "Layers beneath", items: [
    { id: "e1", title: "The deeper layer", body: "What stands beneath the words rests here, unfolding on touch." },
    { id: "e2", title: "The mechanism", body: "The instrument is data, never code: validated, bounded, honest." },
  ] },
  { kind: "cards", title: "A choice of paths", items: [
    { id: "c1", title: "The amber path", body: "Warm, close, human.", accent: "#d8b571" },
    { id: "c2", title: "The violet path", body: "Deep, strange, true.", accent: "#7e74a8" },
  ] },
  { kind: "tree", title: "A possibility tree", root: {
    id: "r", label: "The question", children: [
      { id: "n1", label: "First branch", note: "Where it begins.", children: [{ id: "n11", label: "Deep leaf" }] },
      { id: "n2", label: "Second branch" },
    ],
  } },
  { kind: "palette", title: "A colour world", colors: [
    { id: "p1", name: "Dawn pearl", hex: "#e8d9c3" },
    { id: "p2", name: "Deep tide", hex: "#2a3439" },
    { id: "p3", name: "Worn brass", hex: "#d8b571" },
  ] },
  { kind: "timeline", title: "A river of movements", items: [
    { id: "t1", label: "First movement", when: "before", body: "The awakening." },
    { id: "t2", label: "Second movement", when: "now", body: "The evolution." },
    { id: "t3", label: "Third movement" },
  ] },
  { kind: "compare", title: "Two truths side by side", columns: [
    { id: "k1", title: "Established", rows: ["Held by evidence.", "Measured, repeatable."] },
    { id: "k2", title: "Frontier", rows: ["Reasoned at the edge.", "Offered as seeing."] },
  ] },
  { kind: "diagram", title: "A constellation of a mechanism", nodes: [
    { id: "d1", label: "Source", x: 18, y: 30 },
    { id: "d2", label: "Vessel", x: 50, y: 62 },
    { id: "d3", label: "Return", x: 82, y: 28 },
  ], edges: [{ from: "d1", to: "d2" }, { from: "d2", to: "d3", label: "flows" }] },
  { kind: "field", title: "A small desk", fields: [
    { id: "f1", label: "Name the vessel", kind: "text", value: "" },
    { id: "f2", label: "Its nature", kind: "choice", options: ["watcher", "weaver", "mirror"] },
    { id: "f3", label: "Its measure", kind: "number", value: 7 },
  ] },
  { kind: "meter", title: "One honest measure", label: "Coherence", value: 72, max: 100, tone: "alive" },
  { kind: "canvas", title: "A composed plate", width: 600, height: 300, background: "#10141a", elements: [
    { id: "x1", type: "circle", x: 270, y: 110, r: 42, fill: "#d8b571", opacity: 0.9 },
    { id: "x2", type: "rect", x: 60, y: 60, w: 120, h: 80, fill: "#7e74a8", opacity: 0.5 },
    { id: "x3", type: "line", x: 180, y: 150, w: 240, fill: "#8899aa" },
    { id: "x4", type: "text", x: 210, y: 240, text: "the room, touchable", fill: "#e8d9c3" },
  ] },
];

const STREAM_PIECES = [
  "The instrument rises from the words themselves. ",
  "Adjust the dial and hand it back — ",
  "the room keeps what you shaped.\n\n```vessel\n",
  '{"kind":"meter","label":"Attunement","value":64,"max":100,"tone":"deep"}',
  "\n```",
];

function Probe() {
  const [streamed, setStreamed] = useState("");
  const [drained, setDrained] = useState("");
  const [pending, setPending] = useState(0);
  const [events, setEvents] = useState<string[]>([]);

  const pushEvent = useCallback((ev: VesselEvent) => {
    queueVesselTouch("probe-conv", ev);
    setEvents((p) => [...p, `${ev.kind}/${ev.action} ${ev.componentId || "-"} ${JSON.stringify(ev.values)}`]);
    setPending(countPendingTouches("probe-conv"));
  }, []);

  useEffect(() => {
    setPending(countPendingTouches("probe-conv"));
  }, []);

  const streamStep = () => {
    setStreamed("");
    let i = 0;
    const timer = setInterval(() => {
      if (i >= STREAM_PIECES.length) {
        clearInterval(timer);
        return;
      }
      setStreamed(STREAM_PIECES.slice(0, i + 1).join(""));
      i += 1;
    }, 900);
  };

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ fontSize: 20, marginBottom: 8 }}>Vessel engine probe (mini-service)</h1>
      <p style={{ fontSize: 13, color: "#989", marginBottom: 20 }}>
        Twelve instruments, one renderer. Touch anything — touches queue and ride the next words. Reload to see the memory hold.
      </p>

      <section style={{ marginBottom: 24, padding: 12, border: "1px solid #444", borderRadius: 12 }}>
        <h2 style={{ fontSize: 14, margin: "0 0 8px" }}>1. All twelve instruments (persisted under probe-conv)</h2>
        <VesselRenderer
          specs={SPECS}
          storageScope="probe:msg0"
          onAct={(p) => pushEvent({ kind: "actions", specId: "act", componentId: "", action: "act", values: { prompt: p } })}
          onEvent={pushEvent}
        />
      </section>

      <section style={{ marginBottom: 24, padding: 12, border: "1px solid #444", borderRadius: 12 }}>
        <h2 style={{ fontSize: 14, margin: "0 0 8px" }}>
          2. Touch queue — pending: <strong data-testid="probe-pending">{pending}</strong>
        </h2>
        <button
          type="button"
          data-testid="probe-drain"
          onClick={() => {
            const evs = drainVesselTouches("probe-conv");
            setDrained(renderTouchLines(evs) || "(queue empty)");
            setPending(countPendingTouches("probe-conv"));
          }}
          style={{ padding: "6px 12px", borderRadius: 999, background: "#d8b571", color: "#14161a", border: "none" }}
        >
          Drain the touches (as the send hand does)
        </button>
        <pre data-testid="probe-drained" style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#181c22", color: "#e8d9c3", padding: 10, borderRadius: 8, marginTop: 10 }}>
          {drained || "(nothing drained yet)"}
        </pre>
        {events.length > 0 && (
          <div style={{ fontSize: 11, color: "#9aa", marginTop: 8 }} data-testid="probe-events">
            events seen: {events.join(" | ")}
          </div>
        )}
      </section>

      <section style={{ marginBottom: 24, padding: 12, border: "1px solid #444", borderRadius: 12 }}>
        <h2 style={{ fontSize: 14, margin: "0 0 8px" }}>3. The streaming display law</h2>
        <button
          type="button"
          data-testid="probe-stream"
          onClick={streamStep}
          style={{ padding: "6px 12px", borderRadius: 999, background: "#7e74a8", color: "#fff", border: "none" }}
        >
          Stream an answer with a forming fence
        </button>
        <div data-testid="probe-stream-view" style={{ marginTop: 10, fontSize: 14, lineHeight: 1.7 }}>
          {(() => {
            const view = extractVessel(elideFormingFence(streamed));
            return (
              <>
                <div style={{ whiteSpace: "pre-wrap" }} data-testid="probe-stream-text">
                  {view.text || "(the words hide while the machinery forms)"}
                </div>
                {view.specs.length > 0 && (
                  <VesselRenderer specs={view.specs} storageScope="probe:stream" onEvent={pushEvent} />
                )}
              </>
            );
          })()}
        </div>
        <p style={{ fontSize: 11, color: "#887" }}>
          While the fence forms, only the words show; when it closes, the meter lifts into an instrument. Raw protocol never shows.
        </p>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Probe />);
