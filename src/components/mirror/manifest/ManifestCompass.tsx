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

const ORDER: Station[] = ["intention", "branches", "plan", "reflect"];

const GLYPH: Record<Station, string> = { intention: "N", branches: "E", plan: "S", reflect: "W" };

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

const paragraphs = (a: string) => a.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

/* the plan's steps: one per line, bullets and numbers stripped; a reply of paragraphs yields its paragraphs */
function stepsOf(a: string): string[] {
  const lines = a.split(/\n+/).map((l) => l.replace(/^\s*(?:[-*•–]|\d+[.)])\s*/, "").trim()).filter((l) => l.length > 6);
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
      {ORDER.map((s, i) => (
        <text key={s} x={[0, 92, 0, -92][i]} y={[-90, 5, 100, 5][i]} textAnchor="middle" className={s === station ? "is-on" : undefined}>
          {GLYPH[s]}
        </text>
      ))}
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
          <blockquote className="mf-seal" data-testid="mf-statement">
            <span aria-hidden="true" className="mf-seal__mark">✦</span>
            {statement}
          </blockquote>
          {rest.length > 0 && (
            <div className="mf-sharpen">
              <p className="mf-label">{t("To sharpen it")}</p>
              {rest.map((p, k) => (
                <p key={k} className="mf-prose">{p}</p>
              ))}
            </div>
          )}
          <div className="mf-actions">
            <button type="button" className="rm-pill" data-testid="mf-next-branches" disabled={busy} onClick={() => onNext("branches")}>
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              {t("Lay out the paths")}
            </button>
            <button type="button" className="rm-pill" data-testid="mf-next-plan" disabled={busy} onClick={() => onNext("plan")}>
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              {t("Make it a plan")}
            </button>
            <ListenButton text={cur.turn.a} cacheKey={`mf-int-${cur.i}`} profile={voiceProfile("manifest")} />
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
  if (!turn) return null;
  const paras = paragraphs(turn.a);
  return (
    <div className="mf-station" data-testid="mf-branches">
      <p className="mf-said">{turn.q}</p>
      {turn.loading ? (
        <Waiting text={t("The paths are being traced")} />
      ) : turn.failed ? (
        <p className="mf-err" role="alert">{turn.a}</p>
      ) : (
        <ol className="mf-fork" data-testid="mf-fork">
          {paras.map((p, k) => {
            const m = /^(.{2,70}?)[:—–\-.]\s+([\s\S]+)$/.exec(p);
            const name = m ? m[1].replace(/^\s*(?:path|option)?\s*\d*[.):]?\s*/i, "").replace(/\*+/g, "") || t("A path") : t("A path");
            const body = m ? m[2] : p;
            return (
              <li key={k} className="mf-branch" data-side={k % 2 ? "r" : "l"} data-testid="mf-branch">
                <h4 className="mf-branch__name">{name}</h4>
                <p className="mf-prose">{body}</p>
                <button type="button" className="rm-pill" onClick={() => onPick(`${name}: ${body}`.slice(0, 280))}>
                  <ListChecks className="h-4 w-4" aria-hidden="true" />
                  {t("Plan this path")}
                </button>
              </li>
            );
          })}
        </ol>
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
          <div className="mf-actions">
            <ListenButton text={turn.a} cacheKey={`mf-plan-${keyId}`} profile={voiceProfile("manifest")} />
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
          paragraphs(cur.turn.a).map((p, k) => (
            <p key={k} className="mf-prose mf-prose--ruled">{p}</p>
          ))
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
      ask: (q, thread, language, image) => MANIFEST_CONFIG.ask(FRAME[stationRef.current](q), thread, language, image),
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
