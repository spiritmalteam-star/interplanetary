"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Compass, Feather, GitBranch, ListChecks, PenLine, RotateCcw, Send } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useCrystalKit } from "@/lib/mirror/crystal-context";
import { usePublishActions } from "@/lib/mirror/workspace-actions";
import { WornAccentOrb } from "@/components/ui/intelligence-orb";
import { ListenButton } from "@/components/mirror/ListenButton";
import { voiceProfile } from "@/lib/voice-profiles";
import PublishToGathering from "@/components/gathering/PublishToGathering";
import { extractVessel, elideFormingFence } from "@/lib/vessel/spec";
import { VesselRenderer } from "@/components/vessel/VesselRenderer";
import { FlowCanvas } from "@/components/mirror/flow/FlowCanvas";
import { MANIFEST_CONFIG, ManifestRoom as ConversationRoom, useSimpleRoom, type RoomTurn, type SimpleRoomConfig } from "@/components/mirror/SimpleMirrorRoom";

/* THE COMPASS — Manifest as a navigator's instrument, not a chat window.

   The plate is the compass's face and the four stations stand at its points, clockwise from the north:

     North  Intention   say what you wish to change; the Mirror shapes it into one honest sentence and two sharpening questions
     East   Branches    lay out genuinely different paths for the held intention, each with its honest trade-offs
     South  Action      a small, concrete plan for this week — steps you can really tick off, kept on this device
     West   Reflection  look back on what happened; observations and gentle questions, no promised outcome

   All four are the room's own engine (/api/mirror-os through the room's keep and ask) with a different, plainly worded
   framing — nothing is simulated, and nothing here promises an outcome. A station exists as a fragment only while it can be used. */

type Station = "intention" | "branches" | "plan" | "reflect";

const GLYPH: Record<Station, string> = { intention: "N", branches: "E", plan: "S", reflect: "W" };



const INSTRUMENT = (kind: string, shape: string) =>
  `\n\nAfter the words, add ONE small instrument for the screen as a fenced block that opens with three backticks and the word vessel, holds only JSON, and closes with three backticks. Use kind "${kind}", shaped like ${shape}. Keep every string short and honest; no promises.`;

/* how each station words its ask to the engine — plain, honest, no guarantees. The visitor's own words are what the turn keeps. */
const FRAME: Record<Station, (q: string) => string> = {
  intention: (q) =>
    `Help me shape this into one clear, honest intention in my own voice (a single sentence), then name two short questions that would sharpen it. Make no promises about outcomes.\n\n${q}`,
  branches: (q) =>
    `Lay out two or three genuinely different paths for this, each as its own short paragraph that begins with the path's name and ends with its honest trade-offs. Make no promise about outcomes.\n\n${q}`,
  plan: (q) =>
    `Turn this into a practical plan of five small steps, one per line, each a concrete action I could take this week. Make no promise about outcomes.\n\n${q}`,
  reflect: (q) =>
    `Reflect with me on this experience: offer a few observations and two gentle questions. Make no claim about the future and no promise about outcomes.\n\n${q}`,
};

/* THE SPEED LAW — the answer is short, so it lands swiftly: the visuals around the words are drawn on the screen itself, never written by the Mirror */
const BREVITY: Record<Station, string> = {
  intention: "\n\nBe brief: the whole reply under 80 words.",
  branches: "\n\nBe brief: at most three paths, each no more than two short sentences, the whole reply under 130 words.",
  plan: "\n\nBe brief: five lines, each under 12 words, nothing else.",
  reflect: "\n\nBe brief: the whole reply under 100 words.",
};

/* kept for a future moment when an instrument is worth its cost; not asked for now */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const ASK_INSTRUMENT: Record<Station, string> = {
  intention: INSTRUMENT("cards", `{"kind":"cards","title":"What this intention serves","items":[{"id":"a","title":"a value","body":"one short line"}]} with three items`),
  branches: INSTRUMENT("compare", `{"kind":"compare","title":"Side by side","columns":[{"id":"a","title":"path name","rows":["a gain","a cost"]}]} with one column per path`),
  plan: INSTRUMENT("timeline", `{"kind":"timeline","title":"The week","items":[{"id":"a","label":"the step","when":"Day 1","body":"one short line"}]} with one item per step`),
  reflect: INSTRUMENT("cards", `{"kind":"cards","title":"What stands out","items":[{"id":"a","title":"an observation","body":"one short line"}]} with three items`),
};

const SEEDS: Record<Station, string[]> = {
  intention: MANIFEST_CONFIG.seeds,
  branches: ["Which paths do I really have here?", "What would each choice cost me, and what would it give?"],
  plan: ["Make it a plan I can start this week", "What is the smallest first step?"],
  reflect: ["Here is what happened, and how it felt", "What did I learn from this week?"],
};

const PLACEHOLDER: Record<Station, string> = {
  intention: "Speak your intention…",
  branches: "Name the choice you stand before…",
  plan: "What should the plan be for?",
  reflect: "Write what happened, as you remember it…",
};

/* only the words are read, shown and spoken — an instrument's fence is lifted out and drawn by the vessel beneath */
const wordsOf = (a: string): string => extractVessel(elideFormingFence(a)).text;
const paragraphs = (a: string) => wordsOf(a).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

/* the plan's steps: one per line, bullets and numbers stripped; a reply of paragraphs yields its paragraphs */
function stepsOf(a: string): string[] {
  const lines = wordsOf(a).split(/\n+/).map((l) => l.replace(/^\s*(?:[-*•–]|\d+[.)])\s*/, "").trim()).filter((l) => l.length > 6);
  return lines.slice(0, 8);
}

const DONE_KEY = "mirror:manifest-done";

function useDone() {
  const [done, setDone] = useState<Record<string, boolean[]>>({});
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DONE_KEY);
      if (raw) setDone(JSON.parse(raw) as Record<string, boolean[]>);
    } catch {
      /* the keep stays closed */
    }
  }, []);
  const toggle = useCallback((key: string, i: number, len: number) => {
    setDone((prev) => {
      const row = (prev[key] ?? []).slice(0, len);
      while (row.length < len) row.push(false);
      row[i] = !row[i];
      const next = { ...prev, [key]: row };
      try {
        window.localStorage.setItem(DONE_KEY, JSON.stringify(next));
      } catch {
        /* the keep stays closed */
      }
      return next;
    });
  }, []);
  return { done, toggle };
}

/* ----------------------------------- the face ----------------------------------- */

function Rose({ station }: { station: Station }) {
  return (
    <svg className="mf-rose" viewBox="-100 -100 200 200" aria-hidden="true" data-at={station}>
      <circle r="84" />
      <circle r="58" />
      <path d="M0-92V92M-92 0H92" />
      <path d="M0-80l9 62 62 9-62 9-9 62-9-62-62-9 62-9z" className="mf-rose__star" />
    </svg>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <p className="mf-wait" aria-live="polite">
      <WornAccentOrb size={22} />
      {text}
    </p>
  );
}


/* ------------------------------ the living page ------------------------------ */

/* THE STREAM — the Mirror's words arrive word by word, softly, once; a touch lays the rest down at once. What was already read never replays. */
const REVEALED = new Set<string>();
function Streamed({ id, text }: { id: string; text: string }) {
  const parts = useMemo(() => text.split(/(\s+)/), [text]);
  const reduced = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const seen = REVEALED.has(id) || reduced;
  const [n, setN] = useState(seen ? parts.length : 0);
  useEffect(() => {
    if (REVEALED.has(id) || reduced) {
      setN(parts.length);
      return;
    }
    let i = 0;
    const step = Math.max(2, Math.ceil(parts.length / 70));
    const iv = window.setInterval(() => {
      i += step;
      if (i >= parts.length) {
        REVEALED.add(id);
        setN(parts.length);
        window.clearInterval(iv);
      } else setN(i);
    }, 38);
    return () => window.clearInterval(iv);
  }, [id, parts.length, reduced]);
  const skip = () => { REVEALED.add(id); setN(parts.length); };
  return (
    <span className="mfx-stream" onClick={skip} aria-label={text}>
      <span aria-hidden="true">
        {parts.slice(0, n).map((w, k) => (
          <span key={k} className={n < parts.length && k >= n - 8 ? "mfx-w" : undefined}>{w}</span>
        ))}
      </span>
    </span>
  );
}

/* the seal — an illuminated star the intention is struck into */
function SealArt() {
  return (
    <svg className="mfx-art mfx-seal" viewBox="-60 -60 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="mfx-g" r="1"><stop offset="0" stopColor="#fff6dc" stopOpacity=".95" /><stop offset=".5" stopColor="#f0c878" stopOpacity=".5" /><stop offset="1" stopColor="#f0c878" stopOpacity="0" /></radialGradient>
      </defs>
      <circle r="52" fill="url(#mfx-g)" className="mfx-seal__glow" />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="0" y1="-30" x2="0" y2="-50" transform={`rotate(${i * 30})`} className="mfx-seal__ray" style={{ animationDelay: `${i * 0.12}s` }} />)}
      <path d="M0-26l6 18 19 0-15 11 6 19-16-11-16 11 6-19-15-11 19 0z" className="mfx-seal__star" />
    </svg>
  );
}

/* the clarity check — each question the Mirror asks becomes a card you answer by touch; the ring fills with how clear the intention now feels to you */
function ClarityCheck({ questions, scope }: { questions: string[]; scope: string }) {
  const t = useT();
  const [ans, setAns] = useState<number[]>([]);
  const scored = ans.filter((a) => a >= 0).length;
  const sum = ans.reduce((x, a) => x + (a >= 0 ? a : 0), 0);
  const pct = questions.length ? (sum / (questions.length * 2)) * 100 : 0;
  const LABELS = [t("Not yet"), t("Partly"), t("Clear")];
  return (
    <div className="mfx-quiz" data-testid="mf-clarity">
      <div className="mfx-quiz__head">
        <span className="mfx-ring" style={{ ["--p" as string]: `${pct}%` }} aria-hidden="true"><b>{Math.round(pct)}</b></span>
        <p className="mf-label">{scored ? t("How clear it feels to you") : t("To sharpen it — answer by touch")}</p>
      </div>
      {questions.map((q, i) => (
        <div key={i} className="mfx-q">
          <p className="mf-prose"><Streamed id={`${scope}:q${i}`} text={q} /></p>
          <div className="mfx-opts" role="radiogroup" aria-label={q}>
            {LABELS.map((l, k) => (
              <button key={k} type="button" role="radio" aria-checked={ans[i] === k} className="mfx-opt" data-k={k} onClick={() => setAns((p) => { const n = p.slice(); while (n.length < questions.length) n.push(-1); n[i] = k; return n; })}>{l}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* the paths' board: each path node stands this far below the last, and wears its own colour */
const PATH_STEP = 340;
const PATH_ACCENT = ["#f0c878", "#8fd6c4", "#c8a6ff", "#f29ad0"];

/* the winding path — each step a stone; ticked stones light, and the summit lights when the way is walked */
function PathArt({ count, ticked }: { count: number; ticked: boolean[] }) {
  const n = Math.max(1, count);
  const pts = Array.from({ length: n }, (_, i) => ({ x: 22 + (n === 1 ? 138 : (i * 276) / (n - 1)), y: 62 + Math.sin(i * 1.4) * 26 }));
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  const all = n > 0 && ticked.slice(0, n).filter(Boolean).length === n;
  return (
    <svg className="mfx-art mfx-path" viewBox="0 0 320 120" aria-hidden="true">
      <path d={d} className="mfx-path__way" />
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="9" className="mfx-path__stone" data-on={ticked[i] ? "true" : undefined} />)}
      <g transform={`translate(${pts[n - 1].x + 8} ${pts[n - 1].y - 30})`} className="mfx-path__flag" data-on={all ? "true" : undefined}><path d="M0 28V0l18 7-18 7" /></g>
    </svg>
  );
}

/* the dial — name how the experience sits with you; the needle rests where you say */
function MoodDial() {
  const t = useT();
  const [pick, setPick] = useState<number | null>(null);
  const MOODS = [t("Heavy"), t("Unsure"), t("Steady"), t("Open"), t("Light")];
  const ang = pick === null ? 0 : -70 + pick * 35;
  return (
    <div className="mfx-dial" data-testid="mf-dial">
      <svg className="mfx-art" viewBox="-70 -62 140 76" aria-hidden="true">
        <path d="M-60 0A60 60 0 0 1 60 0" className="mfx-dial__arc" />
        <g className="mfx-dial__needle" style={{ transform: `rotate(${ang}deg)` }}><path d="M0 0L0-50" /><circle r="4" /></g>
      </svg>
      <p className="mf-label">{pick === null ? t("How does it sit with you now?") : MOODS[pick]}</p>
      <div className="mfx-opts" role="radiogroup" aria-label={t("How does it sit with you now?")}>
        {MOODS.map((m, k) => <button key={k} type="button" role="radio" aria-checked={pick === k} className="mfx-opt" data-k={k} onClick={() => setPick(k)}>{m}</button>)}
      </div>
    </div>
  );
}

/* the Mirror's own instrument beneath the words — cards, a timeline or a comparison, drawn by the one shared vessel */
function Instruments({ raw, scope }: { raw: string; scope: string }) {
  const specs = useMemo(() => extractVessel(raw).specs, [raw]);
  if (!specs.length) return null;
  return (
    <div className="mfx-instruments" data-testid="mf-instruments">
      <VesselRenderer specs={specs} storageScope={scope} idPrefix="mf" />
    </div>
  );
}

/* ---------------------------------- the stations ---------------------------------- */

function IntentionStation({ turns, held, setHeld, onNext, onCarry, busy }: { turns: { turn: RoomTurn; i: number }[]; held: number; setHeld: (n: number) => void; onNext: (s: Station) => void; onCarry: (t: RoomTurn) => void; busy: boolean }) {
  const t = useT();
  const cur = turns[held] ?? turns[turns.length - 1];
  if (!cur) return null;
  const paras = paragraphs(cur.turn.a);
  const statement = paras[0] ?? "";
  const rest = paras.slice(1);
  return (
    <div className="mf-station" data-testid="mf-intention">
      {turns.length > 1 && (
        <div className="mf-held" role="group" aria-label={t("Intentions you have shaped")}>
          {turns.map(({ turn }, k) => (
            <button key={k} type="button" className="rm-chip" aria-pressed={k === held} onClick={() => setHeld(k)}>
              {turn.q.length > 38 ? turn.q.slice(0, 36) + "…" : turn.q}
            </button>
          ))}
        </div>
      )}
      <p className="mf-said">{cur.turn.q}</p>
      {cur.turn.loading ? (
        <Waiting text={t("The compass is turning")} />
      ) : cur.turn.failed ? (
        <p className="mf-err" role="alert">{cur.turn.a}</p>
      ) : (
        <>
          <SealArt />
          <blockquote className="mf-seal" data-testid="mf-statement">
            <span aria-hidden="true" className="mf-seal__mark">✦</span>
            <Streamed id={`int:${cur.i}:s`} text={statement} />
          </blockquote>
          {rest.length > 0 && <ClarityCheck key={cur.i} questions={rest} scope={`int:${cur.i}`} />}
          <Instruments raw={cur.turn.a} scope={`mf-int-${cur.i}`} />
          <div className="mf-actions">
            <button type="button" className="rm-pill" data-testid="mf-next-branches" disabled={busy} onClick={() => onNext("branches")}>
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              {t("Lay out the paths")}
            </button>
            <button type="button" className="rm-pill" data-testid="mf-next-plan" disabled={busy} onClick={() => onNext("plan")}>
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              {t("Make it a plan")}
            </button>
            <ListenButton text={wordsOf(cur.turn.a)} cacheKey={`mf-int-${cur.i}`} profile={voiceProfile("manifest")} className="mf-listen" />
            <button type="button" className="rm-pill" data-testid="mf-carry" onClick={() => onCarry(cur.turn)}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {t("Carry to the hall")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function BranchesStation({ turn, onPick }: { turn: RoomTurn | undefined; onPick: (q: string) => void }) {
  const t = useT();
  const [rate, setRate] = useState<number[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  if (!turn) return null;
  const paras = paragraphs(turn.a);
  const split = paras.map((p) => {
    const m = /^(.{2,70}?)[:—–\-.]\s+([\s\S]+)$/.exec(p);
    const name = m ? m[1].replace(/^\s*(?:path|option)?\s*\d*[.):]?\s*/i, "").replace(/\*+/g, "") || t("A path") : t("A path");
    return { name, body: m ? m[2] : p };
  });
  return (
    <div className="mf-station" data-testid="mf-branches">
      <p className="mf-said">{turn.q}</p>
      {turn.loading ? (
        <FlowCanvas
          testId="mf-fork-waiting"
          ariaLabel={t("The paths")}
          height={260}
          flowing
          nodes={[
            { id: "choice", x: 0, y: 0, w: 230, title: t("Your choice"), icon: <Compass className="h-4 w-4" />, accent: "#e8d9b0", role: "trigger", children: <p className="fl-node__text">{turn.q.length > 140 ? `${turn.q.slice(0, 138)}…` : turn.q}</p> },
            { id: "tracing", x: 300, y: 0, w: 250, title: t("The paths are being traced"), icon: <GitBranch className="h-4 w-4" />, accent: "#f0c878", role: "end", waiting: true },
          ]}
          edges={[{ from: "choice", to: "tracing" }]}
        />
      ) : turn.failed ? (
        <p className="mf-err" role="alert">{turn.a}</p>
      ) : (
        <>
          {/* THE PATHS AS A FLOW — the choice is the trigger node; each path is its own node wired from it, with its trade-offs, a fit
              rating and the way on to a plan. Drag to move, pinch to zoom; "Show everything" frames the whole board. */}
          <FlowCanvas
            testId="mf-fork"
            ariaLabel={t("The paths")}
            height="min(62dvh, 540px)"
            fitKey={`${turn.q.length}:${split.length}`}
            nodes={[
              {
                id: "choice",
                x: 0,
                y: Math.max(0, ((split.length - 1) * PATH_STEP) / 2),
                w: 230,
                title: t("Your choice"),
                icon: <Compass className="h-4 w-4" />,
                accent: "#e8d9b0",
                role: "trigger",
                children: <p className="fl-node__text">{turn.q.length > 180 ? `${turn.q.slice(0, 178)}…` : turn.q}</p>,
              },
              ...split.map(({ name, body }, k) => ({
                id: `p${k}`,
                x: 300,
                y: k * PATH_STEP,
                w: 290,
                title: name,
                subtitle: t("Path {n}", { n: k + 1 }),
                icon: <GitBranch className="h-4 w-4" />,
                accent: PATH_ACCENT[k % PATH_ACCENT.length],
                role: "end" as const,
                selected: focus === k,
                testId: "mf-branch",
                children: (
                  <div id={`mf-b-${k}`} className="mf-flow-path" onPointerDown={() => setFocus(k)}>
                    <p className="fl-node__text"><Streamed id={`br:${turn.q.length}:${turn.a.length}:${k}`} text={body} /></p>
                    <div className="mfx-rate" role="radiogroup" aria-label={t("How well does this path fit you?")}>
                      <span className="mf-label">{t("Fit")}</span>
                      {[1, 2, 3, 4, 5].map((v) => (
                        <button key={v} type="button" role="radio" aria-checked={rate[k] === v} className="mfx-dot" data-on={(rate[k] ?? 0) >= v ? "true" : undefined} aria-label={String(v)} onClick={() => setRate((p) => { const n = p.slice(); while (n.length < split.length) n.push(0); n[k] = v; return n; })} />
                      ))}
                    </div>
                    <button type="button" className="rm-pill fl-plan" onClick={() => onPick(`${name}: ${body}`.slice(0, 280))}>
                      <ListChecks className="h-4 w-4" aria-hidden="true" />
                      {t("Plan this path")}
                    </button>
                  </div>
                ),
              })),
            ]}
            edges={split.map((_, k) => ({ from: "choice", to: `p${k}` }))}
          />
          {rate.some((v) => v > 0) && (
            <div className="mfx-bars" data-testid="mf-bars" aria-label={t("How the paths fit you")}>
              {split.map(({ name }, k) => (
                <div key={k} className="mfx-bar"><span>{name.length > 18 ? name.slice(0, 17) + "…" : name}</span><i style={{ width: `${((rate[k] ?? 0) / 5) * 100}%` }} /></div>
              ))}
            </div>
          )}
          <Instruments raw={turn.a} scope={`mf-br-${turn.q.length}`} />
        </>
      )}
    </div>
  );
}

function PlanStation({ turn, keyId, done, toggle, onCarry }: { turn: RoomTurn | undefined; keyId: string; done: Record<string, boolean[]>; toggle: (key: string, i: number, len: number) => void; onCarry: (t: RoomTurn) => void }) {
  const t = useT();
  const steps = useMemo(() => (turn && !turn.loading && !turn.failed ? stepsOf(turn.a) : []), [turn]);
  if (!turn) return null;
  const row = done[keyId] ?? [];
  const ticked = steps.filter((_, i) => row[i]).length;
  return (
    <div className="mf-station" data-testid="mf-plan">
      <p className="mf-said">{turn.q}</p>
      {turn.loading ? (
        <Waiting text={t("The steps are being laid")} />
      ) : turn.failed ? (
        <p className="mf-err" role="alert">{turn.a}</p>
      ) : (
        <>
          <p className="mf-progress" aria-live="polite" data-testid="mf-progress">
            <span className="mf-progress__ring" style={{ ["--p" as string]: `${steps.length ? (ticked / steps.length) * 100 : 0}%` }} aria-hidden="true" />
            {t("{done} of {total} steps taken", { done: ticked, total: steps.length })}
          </p>
          <PathArt count={steps.length} ticked={steps.map((_, i) => Boolean(row[i]))} />
          <ul className="mf-steps">
            {steps.map((s, i) => (
              <li key={i}>
                <button type="button" className="mf-step" role="checkbox" aria-checked={Boolean(row[i])} data-testid="mf-step" onClick={() => toggle(keyId, i, steps.length)}>
                  <span className="mf-step__box" aria-hidden="true">{row[i] && <Check className="h-4 w-4" />}</span>
                  <span className="mf-step__text">{s}</span>
                </button>
              </li>
            ))}
          </ul>
          <Instruments raw={turn.a} scope={`mf-plan-${keyId}`} />
          <div className="mf-actions">
            <ListenButton text={wordsOf(turn.a)} cacheKey={`mf-plan-${keyId}`} profile={voiceProfile("manifest")} className="mf-listen" />
            <button type="button" className="rm-pill" onClick={() => onCarry(turn)}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {t("Carry to the hall")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ReflectStation({ turns }: { turns: { turn: RoomTurn; i: number }[] }) {
  const t = useT();
  const cur = turns[turns.length - 1];
  if (!cur) return null;
  const earlier = turns.slice(0, -1).reverse();
  return (
    <div className="mf-station" data-testid="mf-reflect">
      <div className="mf-leaf">
        <p className="mf-said">{cur.turn.q}</p>
        {cur.turn.loading ? (
          <Waiting text={t("Listening back")} />
        ) : cur.turn.failed ? (
          <p className="mf-err" role="alert">{cur.turn.a}</p>
        ) : (
          <>
            <MoodDial />
            {paragraphs(cur.turn.a).map((p, k) =>
              /\?\s*$/.test(p) ? (
                <div key={k} className="mfx-ask">
                  <p className="mf-prose mf-prose--ruled"><Streamed id={`rf:${cur.i}:${cur.turn.a.length}:${k}`} text={p} /></p>
                  <textarea className="mfx-note" rows={2} placeholder={t("Your own words — kept only here")} aria-label={t("Your own words")} />
                </div>
              ) : (
                <p key={k} className="mf-prose mf-prose--ruled"><Streamed id={`rf:${cur.i}:${cur.turn.a.length}:${k}`} text={p} /></p>
              ),
            )}
            <Instruments raw={cur.turn.a} scope={`mf-rf-${cur.i}`} />
          </>
        )}
      </div>
      {earlier.length > 0 && (
        <div className="mf-journal" data-testid="mf-journal">
          <p className="mf-label">{t("Earlier leaves")}</p>
          {earlier.map(({ turn, i }) => (
            <details key={i} className="mf-entry">
              <summary>{turn.q.length > 90 ? turn.q.slice(0, 88) + "…" : turn.q}</summary>
              {paragraphs(turn.a).map((p, k) => (
                <p key={k} className="mf-prose">{p}</p>
              ))}
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------- the room ------------------------------------- */

export function ManifestCompass() {
  const stationRef = useRef<Station>("intention");
  const config = useMemo<SimpleRoomConfig>(
    () => ({
      ...MANIFEST_CONFIG,
      ask: (q, thread, language, image) => MANIFEST_CONFIG.ask(FRAME[stationRef.current](q) + BREVITY[stationRef.current], thread, language, image),
    }),
    []
  );
  const room = useSimpleRoom(config);
  const { t, thread, busy, send, clear, publishTurn, setPublishTurn } = room;
  const [station, setStationState] = useState<Station>("intention");
  const [held, setHeld] = useState(-1);
  const [text, setText] = useState("");
  const [armed, setArmed] = useState(false);
  const armTimer = useRef<number | null>(null);
  const { done, toggle } = useDone();

  const setStation = useCallback((s: Station) => {
    stationRef.current = s;
    setStationState(s);
  }, []);

  const byStation = useMemo(() => {
    const m: Record<Station, { turn: RoomTurn; i: number }[]> = { intention: [], branches: [], plan: [], reflect: [] };
    thread.forEach((turn, i) => {
      const tag = (turn.tag as Station | undefined) ?? "intention";
      (m[tag] ?? m.intention).push({ turn, i });
    });
    return m;
  }, [thread]);

  const heldIdx = held < 0 ? byStation.intention.length - 1 : Math.min(held, byStation.intention.length - 1);
  const heldTurn = byStation.intention[heldIdx]?.turn;
  const heldWords = heldTurn && !heldTurn.loading && !heldTurn.failed ? paragraphs(heldTurn.a)[0] ?? heldTurn.q : "";

  /* speak into a station: the framing rides the ask, the visitor's own words stay on the turn */
  const speak = useCallback(
    (raw: string, at: Station = stationRef.current) => {
      const v = raw.trim();
      if (!v || busy) return;
      setStation(at);
      setText("");
      void send(v, at);
    },
    [busy, send, setStation]
  );

  const hasAny = thread.length > 0;
  const next = useCallback(
    (s: Station) => {
      if (!heldWords) {
        setStation(s);
        return;
      }
      speak(heldWords, s);
    },
    [heldWords, speak, setStation]
  );

  usePublishActions("manifest", {
    intention: { run: () => setStation("intention"), active: station === "intention" },
    branches: { run: () => setStation("branches"), active: station === "branches", busy: busy && station === "branches" },
    plan: { run: () => setStation("plan"), active: station === "plan", busy: busy && station === "plan" },
    reflect: { run: () => setStation("reflect"), active: station === "reflect", busy: busy && station === "reflect" },
  });

  const lastOf = (s: Station) => byStation[s][byStation[s].length - 1]?.turn;
  const planKey = (() => {
    const e = byStation.plan[byStation.plan.length - 1];
    return e ? `${e.i}:${e.turn.a.length}` : "";
  })();

  const arm = () => {
    if (armed) {
      setArmed(false);
      clear();
      setHeld(-1);
      setStation("intention");
      return;
    }
    setArmed(true);
    if (armTimer.current) window.clearTimeout(armTimer.current);
    armTimer.current = window.setTimeout(() => setArmed(false), 4200);
  };
  useEffect(() => () => { if (armTimer.current) window.clearTimeout(armTimer.current); }, []);

  const empty = byStation[station].length === 0;
  const prefill = station === "branches" || station === "plan" ? heldWords : "";

  return (
    <div className="mf-root" data-crystal-room="manifest" data-station={station} data-testid="manifest-compass">
      <Rose station={station} />
      <header className="mf-head">
        <p className="mf-dir" aria-hidden="true">{GLYPH[station]}</p>
        <h3 data-testid="mf-station-name">
          {station === "intention" ? t("Intention") : station === "branches" ? t("Branches") : station === "plan" ? t("Action") : t("Reflection")}
        </h3>
        <p className="mf-sub">
          {station === "intention"
            ? t("Say what you wish to change — the Mirror shapes it with you.")
            : station === "branches"
              ? t("Genuinely different paths, with their honest trade-offs.")
              : station === "plan"
                ? t("Small steps you can really take, kept on this device.")
                : t("Look back without promising anything about what comes next.")}
        </p>
      </header>

      <div className="mf-body" data-testid="mf-body">
        {empty ? (
          <div className="mf-invite" data-testid="mf-invite">
            <Compass className="mf-invite__compass" aria-hidden="true" />
            <p className="mf-lede">
              {station === "intention"
                ? t("Begin at the north: speak what you wish to change.")
                : station === "branches" && !heldWords
                  ? t("Shape an intention first — the paths are laid out for it — or name the choice you stand before.")
                  : station === "plan" && !heldWords
                    ? t("Shape an intention first, or say what the plan is for.")
                    : station === "reflect"
                      ? t("Write what happened, as you remember it. Nothing here predicts what comes next.")
                      : t("The paths are laid out for the intention you hold.")}
            </p>
            {prefill && (
              <button type="button" className="rm-pill mf-go" data-testid="mf-go" disabled={busy} onClick={() => speak(prefill, station)}>
                {station === "branches" ? <GitBranch className="h-4 w-4" aria-hidden="true" /> : <ListChecks className="h-4 w-4" aria-hidden="true" />}
                {station === "branches" ? t("Lay out the paths for my intention") : t("Make a plan for my intention")}
              </button>
            )}
            <div className="mf-sparks" role="group" aria-label={t("Ways to begin")}>
              {SEEDS[station].map((seed) => (
                <button key={seed} type="button" className="rm-chip" data-testid="simple-room-seed" onClick={() => speak(seed)}>
                  <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(seed)}
                </button>
              ))}
            </div>
          </div>
        ) : station === "intention" ? (
          <IntentionStation turns={byStation.intention} held={heldIdx} setHeld={setHeld} onNext={next} onCarry={setPublishTurn} busy={busy} />
        ) : station === "branches" ? (
          <BranchesStation turn={lastOf("branches")} onPick={(q) => speak(q, "plan")} />
        ) : station === "plan" ? (
          <PlanStation turn={lastOf("plan")} keyId={planKey} done={done} toggle={toggle} onCarry={setPublishTurn} />
        ) : (
          <ReflectStation turns={byStation.reflect} />
        )}
      </div>

      <form
        className="mf-compose"
        onSubmit={(e) => {
          e.preventDefault();
          speak(text);
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              speak(text);
            }
          }}
          rows={1}
          placeholder={t(PLACEHOLDER[station])}
          aria-label={t(PLACEHOLDER[station])}
          data-testid="simple-room-input"
        />
        <button type="submit" className="mf-send" disabled={busy || !text.trim()} aria-label={t("Send")} title={t("Send")} data-testid="simple-room-send">
          {station === "reflect" ? <PenLine className="h-5 w-5" aria-hidden="true" /> : <Feather className="h-5 w-5" aria-hidden="true" />}
        </button>
        {hasAny && (
          <button type="button" className={armed ? "rm-pill mf-fresh mf-fresh--armed" : "rm-pill rm-pill--icon mf-fresh"} onClick={arm} disabled={busy} data-testid="mf-fresh" aria-label={armed ? t("Touch again to clear this compass") : t("Begin a fresh compass")} title={armed ? t("Touch again to clear this compass") : t("Begin a fresh compass")}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {armed && <span>{t("Clear it?")}</span>}
          </button>
        )}
      </form>

      <PublishToGathering
        open={publishTurn !== null}
        onClose={() => setPublishTurn(null)}
        payload={
          publishTurn && MANIFEST_CONFIG.publish
            ? {
                sourcePortal: MANIFEST_CONFIG.publish.portal,
                recentSector: MANIFEST_CONFIG.publish.sector,
                titleHint: publishTurn.q.slice(0, 120),
                suggestedTitle: publishTurn.q.slice(0, 140),
                preview: publishTurn.a.slice(0, 4000),
                cover: publishTurn.imageUrl ?? null,
                refUrl: publishTurn.imageUrl ?? null,
                generic: MANIFEST_CONFIG.publish.generic,
                contentTypeLabel: MANIFEST_CONFIG.publish.typeLabel,
              }
            : null
        }
      />
    </div>
  );
}

/* the workspace's door: inside the Manifest crystal the compass stands; outside it (the mosaic rested, a plain tab) the same
   room engine keeps its simple conversation form */
export function ManifestRoom() {
  const kit = useCrystalKit();
  return kit === "manifest" ? <ManifestCompass /> : <ConversationRoom />;
}

export default ManifestRoom;
