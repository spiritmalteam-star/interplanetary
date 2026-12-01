"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, Box, Sparkles } from "lucide-react";
import { VesselRenderer } from "@/components/vessel/VesselRenderer";
import { specKeyOf, validateSpec, type VesselSpec } from "@/lib/vessel/spec";
import { loadVesselState } from "@/lib/vessel/store";

type Room = "manifest" | "invent";
type Values = Record<string, number | string | boolean>;
type Snapshot = Record<string, Values>;

// The preview deliberately uses the existing production contract and renderer.
// These curated fixtures are examples, never presented as live M.E. outputs.
const raw = {
  manifest: [
    { kind: "cards", title: "Choose a setting", items: [
      { id: "coast", title: "Ocean sanctuary", body: "Open horizons and gentle movement.", accent: "#74b7bd" },
      { id: "forest", title: "Forest retreat", body: "Shelter, stillness and natural textures.", accent: "#829e77" },
      { id: "mountain", title: "Mountain horizon", body: "Space, perspective and possibility.", accent: "#ba99ce" },
    ] },
    { kind: "slider", title: "Shape the atmosphere", items: [
      { id: "light", label: "Light", min: 0, max: 100, step: 5, value: 65, unit: "%" },
      { id: "horizon", label: "Openness", min: 0, max: 100, step: 5, value: 60, unit: "%" },
    ] },
    { kind: "palette", title: "Set the tone", colors: [
      { id: "pearl", name: "Pearl", hex: "#e8cdbb" },
      { id: "lilac", name: "Lilac", hex: "#b7a5de" },
      { id: "jade", name: "Jade", hex: "#87c5b3" },
      { id: "amber", name: "Amber", hex: "#e1ad67" },
    ] },
    { kind: "actions", title: "Continue your exploration", items: [
      { id: "expand", label: "Develop this place", prompt: "Develop the selected setting into a more detailed vision." },
      { id: "path", label: "Explore a pathway", prompt: "Explore practical pathways toward the selected experience." },
    ] },
  ],
  invent: [
    { kind: "cards", title: "Choose the material", items: [
      { id: "wood", title: "Wood", body: "Warm, tactile and easy to prototype.", accent: "#b28a65" },
      { id: "metal", title: "Aluminium", body: "Lightweight metal construction.", accent: "#9da9bf" },
      { id: "polymer", title: "Polymer", body: "A flexible starting point for a prototype.", accent: "#85b7bc" },
    ] },
    { kind: "slider", title: "Adjust the concept", items: [
      { id: "width", label: "Platform width", min: 12, max: 32, step: 1, value: 22, unit: "cm" },
      { id: "tilt", label: "Support angle", min: 15, max: 75, step: 5, value: 45, unit: "°" },
    ] },
    { kind: "tree", title: "Explore the components", root: {
      id: "stand", label: "Adjustable reading stand", children: [
        { id: "platform", label: "Platform", note: "The surface that supports the book." },
        { id: "hinge", label: "Hinge", note: "The pivot that changes the reading angle." },
        { id: "base", label: "Base", note: "The foundation that supports the assembly." },
      ],
    } },
    { kind: "actions", title: "Develop the prototype", items: [
      { id: "mechanism", label: "Explore the mechanism", prompt: "Explore the mechanism and constraints of this reading stand concept." },
      { id: "alternative", label: "Compare alternatives", prompt: "Compare alternative constructions for this reading stand." },
    ] },
  ],
};
const specs: Record<Room, VesselSpec[]> = {
  manifest: raw.manifest.map(validateSpec).filter((s): s is VesselSpec => s !== null),
  invent: raw.invent.map(validateSpec).filter((s): s is VesselSpec => s !== null),
};

const palettes = { pearl: "#e8cdbb", lilac: "#b7a5de", jade: "#87c5b3", amber: "#e1ad67" };
const materials = { wood: "#b28a65", metal: "#9da9bf", polymer: "#85b7bc" };
const noSubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
function chosen(values: Values, choices: string[], fallback: string) {
  return choices.find((id) => values[id] === true) ?? fallback;
}
function numeric(values: Values, id: string, fallback: number, min: number, max: number) {
  const value = values[id];
  return typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function RoomDemo({ room }: { room: Room }) {
  const id = "reflectme-vessel-preview-v1-" + room;
  const instruments = specs[room];
  const [snapshot, setSnapshot] = useState<Snapshot>(() => loadVesselState(id));
  const [lastChange, setLastChange] = useState("");
  const [draft, setDraft] = useState("");
  const [copyResult, setCopyResult] = useState("");
  function read(index: number): Values {
    const spec = instruments[index];
    return spec ? snapshot[specKeyOf(spec, index)] ?? {} : {};
  }
  const selection = read(0), params = read(1), palette = read(2);
  const place = chosen(selection, ["coast", "forest", "mountain"], "coast");
  const tone = chosen(palette, Object.keys(palettes), "pearl") as keyof typeof palettes;
  const material = chosen(selection, Object.keys(materials), "wood") as keyof typeof materials;
  const light = numeric(params, "light", 65, 0, 100);
  const horizon = numeric(params, "horizon", 60, 0, 100);
  const width = numeric(params, "width", 22, 12, 32);
  const tilt = numeric(params, "tilt", 45, 15, 75);
  const accent = room === "manifest" ? palettes[tone] : materials[material];
  const placeLabel = { coast: "Ocean sanctuary", forest: "Forest retreat", mountain: "Mountain horizon" }[place as "coast" | "forest" | "mountain"];

  function continuation(prompt: string) {
    const context = room === "manifest"
      ? "Setting: " + placeLabel + ". Light: " + light + "%. Openness: " + horizon + "%. Tone: " + tone + "."
      : "Concept: adjustable reading stand. Material: " + material + ". Platform width: " + width + " cm. Support angle: " + tilt + " degrees.";
    setDraft(prompt + "\n\n" + context);
    setCopyResult("");
  }
  return (
    <section style={{ "--scope-a": accent } as CSSProperties} className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground">
          <div className="flex items-center justify-between gap-2 px-5 pt-5">
            <div>
              <p className="text-[10px] uppercase tracking-[.2em] text-muted-foreground">{room === "manifest" ? "Living possibilities" : "Prototype concept"}</p>
              <h2 className="mt-1 text-lg font-semibold">{room === "manifest" ? placeLabel : "Adjustable reading stand"}</h2>
            </div>
            {room === "manifest" ? <Compass aria-hidden className="size-5 shrink-0 text-muted-foreground" /> : <Box aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
          </div>
          {room === "manifest" ? (
            <svg viewBox="0 0 360 230" className="block h-auto w-full" role="img" aria-label="Conceptual landscape that changes with the selected setting, light, openness and colour">
              <defs><linearGradient id="preview-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={accent} stopOpacity={.17 + light / 150}/><stop offset="1" stopColor={accent} stopOpacity=".1"/></linearGradient></defs>
              <rect x="12" y="10" width="336" height="205" rx="22" fill="url(#preview-sky)" />
              <circle cx={110 + horizon * 1.35} cy="68" r={14 + light / 4} fill={accent} opacity={.35 + light / 160}/>
              {place === "mountain" ? <g fill={accent}><path d="M12 155 100 57 178 155 245 78 348 155V215H12Z" opacity=".46"/><path d="M12 174 82 119 166 174 258 116 348 174V215H12Z" opacity=".72"/></g> : place === "forest" ? <g fill={accent}>{[35,82,130,200,254,312].map((x,i)=><path key={x} d={`M${x-25} 170L${x} ${80+(i%3)*13}L${x+25} 170Z`} opacity={.38+(i%3)*.13}/>)}</g> : <g fill="none" stroke={accent} strokeWidth="2">{[0,1,2,3].map(i=><path key={i} d={`M18 ${140+i*15} Q100 ${125+i*15} 180 ${140+i*15} T342 ${140+i*15}`} opacity={.5+i*.12}/>)}</g>}
              <path d="M12 188 Q180 164 348 188 V215 H12Z" fill={accent} opacity=".25"/>
              <path d={`M180 215 Q${90+horizon} 188 180 165`} fill="none" stroke="currentColor" strokeOpacity=".24" strokeWidth="2" strokeDasharray="3 5"/>
            </svg>
          ) : (
            <svg viewBox="0 0 360 230" className="block h-auto w-full" role="img" aria-label="Reading stand concept that changes with width, material and angle">
              <rect x="12" y="10" width="336" height="205" rx="22" fill={accent} opacity=".09"/>
              <path d="M30 184H330M30 196H330M30 208H330" stroke="currentColor" strokeOpacity=".1" fill="none"/>
              <path d={`M${180-width*3.8} 181 H${180+width*3.8} L${190+width*3.8} 192 H${170-width*3.8}Z`} fill={accent} opacity=".74" stroke="currentColor" strokeOpacity=".2"/>
              <path d={`M180 181 L${180+70*Math.cos(tilt*Math.PI/180)} ${181-70*Math.sin(tilt*Math.PI/180)}`} stroke={accent} strokeWidth="7" strokeLinecap="round"/>
              <g transform={`translate(180 162) rotate(${-tilt})`}>
                <rect x={-width*2.8} y="-43" width={width*5.6} height="86" rx="6" fill={accent} stroke="currentColor" strokeOpacity=".35"/>
                <path d={`M${-width*2.5} 30H${width*2.5}`} stroke="currentColor" strokeOpacity=".3" strokeWidth="3" strokeLinecap="round"/>
              </g>
              <circle cx="180" cy="181" r="6" fill={accent} stroke="currentColor" strokeOpacity=".45"/>
              <path d={`M${180-width*3.8} 202H${180+width*3.8}`} stroke="currentColor" strokeOpacity=".35" strokeDasharray="3 3"/>
            </svg>
          )}
          <div className="grid grid-cols-2 gap-2 border-t border-border p-4 text-sm">
            <div><span className="block text-xs text-muted-foreground">{room === "manifest" ? "Light" : "Platform"}</span><span className="tabular-nums font-semibold">{room === "manifest" ? light + "%" : width + " cm"}</span></div>
            <div><span className="block text-xs text-muted-foreground">{room === "manifest" ? "Openness" : "Angle"}</span><span className="tabular-nums font-semibold">{room === "manifest" ? horizon + "%" : tilt + "°"}</span></div>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{room === "manifest" ? "A visual exploration, not a prediction." : "An illustrative design concept, not a validated engineering blueprint."} Changes update the illustration locally.</p>
        {lastChange && <p role="status" className="mt-3 break-words rounded-xl border border-border p-3 text-sm">{lastChange}</p>}
        {draft && (
          <div className="mt-4 rounded-2xl border border-border p-4">
            <label htmlFor="preview-draft" className="text-sm font-medium">Continuation draft</label>
            <p className="mt-1 text-xs text-muted-foreground">Copy this into your M.E. conversation. No request or credits have been sent from this preview.</p>
            <textarea id="preview-draft" readOnly value={draft} rows={5} className="mt-2 w-full resize-y rounded-lg border border-border bg-background p-2 text-sm"/>
            <button type="button" className="mt-2 rounded-full border border-border px-4 py-2 text-sm" onClick={async () => {
              try { await navigator.clipboard.writeText(draft); setCopyResult("Copied"); }
              catch { setCopyResult("Select the text above to copy it manually."); }
            }}>Copy continuation</button>
            <span role="status" className="ml-2 text-xs text-muted-foreground">{copyResult}</span>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <VesselRenderer specs={instruments} creationId={id}
          onChange={(summary, title, _componentId, _value, all) => {
            setLastChange(summary);
            const index = instruments.findIndex(s => s.title === title);
            const spec = instruments[index];
            if (all && spec) {
              const key = specKeyOf(spec, index);
              setSnapshot(current => ({ ...current, [key]: { ...current[key], ...all } }));
            }
          }}
          onAct={continuation}/>
      </div>
    </section>
  );
}

export default function VesselPreview() {
  const [room, setRoom] = useState<Room>("manifest");
  const mounted = useSyncExternalStore(noSubscribe, clientSnapshot, serverSnapshot);
  return (
    <main className="fixed inset-0 z-10 overflow-y-auto overscroll-contain bg-background text-foreground">
      <div className="mx-auto max-w-5xl px-4 pb-12 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold"><Sparkles aria-hidden className="size-4"/> ReflectMe</Link>
          <Link href="/" className="flex items-center gap-1 text-xs text-muted-foreground">Return to Mirror <ArrowUpRight aria-hidden className="size-3"/></Link>
        </header>
        <div className="py-6 sm:py-9">
          <p className="text-xs uppercase tracking-[.2em] text-muted-foreground">Interactive Vessel · Preview</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Explore. Adjust. Create.</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Try the real shared interaction renderer with two curated examples. Live Mirror generation is not connected in this preview.</p>
          <div aria-label="Choose a preview" className="mt-5 flex flex-wrap gap-2">
            {(["manifest", "invent"] as const).map(r => (
              <button key={r} type="button" aria-pressed={room === r} onClick={() => setRoom(r)}
                className={`rounded-full border px-5 py-2.5 text-sm transition-colors ${room === r ? "border-foreground bg-foreground text-background" : "border-border text-foreground"}`}>
                {r === "manifest" ? "Manifest" : "Invent"}
              </button>
            ))}
          </div>
        </div>
        {mounted ? <RoomDemo key={room} room={room}/> : <p className="text-sm text-muted-foreground">Preparing interactive preview…</p>}
      </div>
    </main>
  );
}
