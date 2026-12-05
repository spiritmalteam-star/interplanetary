"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Feather, Flame, Hammer, RotateCcw, Zap } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { useCrystalKit } from "@/lib/mirror/crystal-context";
import { usePublishActions } from "@/lib/mirror/workspace-actions";
import { forgeDomains, forgePhases, forgeScales, forgeSparks, inventTools, toolPhases } from "@/lib/data/invent";
import type { ForgeDialOption } from "@/lib/mirror-types";
import { WornAccentOrb } from "@/components/ui/intelligence-orb";
import { SigilForIntent } from "@/components/mirror/MirrorOSForge";
import { InventionDraft, deriveForm } from "@/components/mirror/InventionDraft";
import { ListenButton } from "@/components/mirror/ListenButton";
import { voiceProfile } from "@/lib/voice-profiles";
import PublishToGathering from "@/components/gathering/PublishToGathering";
import { AttachmentChips, ChatInputExtras } from "@/components/mirror/ChatInputExtras";
import { hasPendingAttachments, type ChatAttachment } from "@/components/mirror/attachments";
import { INVENT_CONFIG, InventRoom as ConversationRoom, useSimpleRoom, type RoomTurn } from "@/components/mirror/SimpleMirrorRoom";

/* THE LABORATORY — Invent as a workshop, not a chat window.

   A Tesla-inspired laboratory: the wide plate is a drafting table (blueprint vellum under
   copper and brass), and the coil of stations beside it are the laboratory's real instruments:

     Bench        the invention canvas — the conversation with the forge, written as numbered plates
     Blueprints   every plate of this canvas, laid out to return to
     Instruments  the four bench presences (Crucible, Name-Giver, Nature Mirror, Honest Spark)
     Strike       turn three dials, strike the coil, and a creation climbs out of it
     Publish      carry the latest finished plate to the hall
     New idea     a clean canvas

   Every one of them is the engine the Forge has always had: the room engine (the device's keep,
   the ask, the whispers), /api/invent-tool, /api/forge. A station exists as a fragment only while
   it can really be used. Nothing here is simulated. */

type Station = "bench" | "blueprints" | "instruments" | "strike";

const plateNo = (i: number) => String(i + 1).padStart(2, "0");

/* ---------------------------- the drafting table ---------------------------- */

function Plate({ turn, n, last, busy, onProceed, proceed }: { turn: RoomTurn; n: number; last: boolean; busy: boolean; onProceed: (q: string) => void; proceed: string[] }) {
  const t = useT();
  const paras = useMemo(() => turn.a.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean), [turn.a]);
  return (
    <article className="in-plate" id={`in-plate-${n}`} data-testid="in-plate" data-failed={turn.failed ? "true" : undefined} data-n={n}>
      <header className="in-plate__head">
        <span className="in-plate__no">{plateNo(n)}</span>
        <p className="in-plate__brief">{turn.q}</p>
      </header>
      {turn.loading ? (
        <p className="in-plate__wait" aria-live="polite">
          <WornAccentOrb size={22} />
          {t("The coil is charging")}
        </p>
      ) : turn.failed ? (
        <p className="in-plate__err" role="alert">
          {turn.a}
        </p>
      ) : (
        <div className="in-plate__body">
          {paras.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
      {last && !busy && !turn.loading && !turn.failed && turn.a.trim() && (
        <div className="in-plate__next" data-testid="simple-room-proceed">
          {proceed.map((chip) => (
            <button key={chip} type="button" className="rm-chip" data-testid="simple-room-proceed-chip" onClick={() => onProceed(chip)}>
              {t(chip)}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

function Bench({ room }: { room: ReturnType<typeof useSimpleRoom> }) {
  const t = room.t;
  const { thread, draft, setDraft, busy, send, empty, whisperRow, proceedRow, bodyRef } = room;
  return (
    <div className="in-bench" data-testid="simple-room" data-station="bench">
      <div className="in-canvas" ref={bodyRef} data-testid="simple-room-thread">
        {empty ? (
          <div className="in-blank">
            <svg className="in-blank__draft" viewBox="0 0 220 120" aria-hidden="true">
              <circle cx="110" cy="60" r="44" />
              <circle cx="110" cy="60" r="28" />
              <path d="M10 60h200M110 6v108M72 22l76 76M148 22L72 98" />
              <path d="M96 60l10 14 20-30" className="in-blank__arc" />
            </svg>
            <h3>{t("A clean drafting sheet")}</h3>
            <p>{t("Bring a spark. The forge draws it into form with you, plate by plate.")}</p>
            <div className="in-sparks" role="group" aria-label={t("Sparks to begin from")}>
              {whisperRow.map((seed) => (
                <button key={seed} type="button" className="rm-chip" data-testid="simple-room-seed" onClick={() => void send(seed)}>
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(seed)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="in-sheet">
            {thread.map((turn, i) => (
              <Plate key={`${i}-${turn.q.slice(0, 24)}`} turn={turn} n={i} last={i === thread.length - 1} busy={busy} onProceed={(q) => void send(q)} proceed={proceedRow} />
            ))}
          </div>
        )}
      </div>
      <form
        className="in-transmitter"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            }
          }}
          rows={1}
          placeholder={t(INVENT_CONFIG.placeholderKey)}
          aria-label={t(INVENT_CONFIG.placeholderKey)}
          data-testid="simple-room-input"
        />
        <button type="submit" className="in-send" disabled={busy || !draft.trim()} aria-label={t("Send")} title={t("Send")} data-testid="simple-room-send">
          <Feather className="h-5 w-5" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

/* ----------------------------- the blueprints ----------------------------- */

function Blueprints({ room, open }: { room: ReturnType<typeof useSimpleRoom>; open: (n: number) => void }) {
  const t = room.t;
  const done = room.thread.map((turn, i) => ({ turn, i })).filter(({ turn }) => !turn.loading && !turn.failed && turn.a.trim());
  if (done.length === 0)
    return (
      <div className="in-blank in-blank--small" data-testid="in-blueprints-empty">
        <h3>{t("No blueprints yet")}</h3>
        <p>{t("Every plate you draw at the bench is kept here, on this device, to return to.")}</p>
      </div>
    );
  return (
    <ol className="in-blueprints" data-testid="in-blueprints">
      {[...done].reverse().map(({ turn, i }) => (
        <li key={`${i}-${turn.q.slice(0, 16)}`}>
          <button type="button" className="in-bp" data-testid="in-blueprint" onClick={() => open(i)}>
            <span className="in-bp__no">{plateNo(i)}</span>
            <span className="in-bp__brief">{turn.q}</span>
            <span className="in-bp__gist">{turn.a.replace(/\s+/g, " ").slice(0, 150)}…</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------- instruments ------------------------------- */

function Instruments() {
  const t = useT();
  const toolStatus = useMirror((s) => s.toolStatus);
  const toolId = useMirror((s) => s.toolId);
  const toolInput = useMirror((s) => s.toolInput);
  const toolError = useMirror((s) => s.toolError);
  const toolResult = useMirror((s) => s.toolResult);
  const setToolId = useMirror((s) => s.setToolId);
  const setToolInput = useMirror((s) => s.setToolInput);
  const workTool = useMirror((s) => s.workTool);
  const [phase, setPhase] = useState(0);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const tool = inventTools.find((x) => x.id === toolId) ?? null;

  useEffect(() => {
    if (toolStatus !== "working") return;
    const id = window.setInterval(() => setPhase((p) => (p + 1) % toolPhases.length), 1900);
    return () => window.clearInterval(id);
  }, [toolStatus]);

  /* in the narrow, tall window the rack stands above the bench: choosing an instrument brings its bench into the
     eye, and the gift it makes is brought into the eye the moment it arrives (never left below the fold) */
  const benchRef = useRef<HTMLDivElement | null>(null);
  const bringIntoEye = useCallback((el: Element | null) => {
    if (!el) return;
    const calm = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, []);
  useEffect(() => {
    if (toolStatus === "ready") bringIntoEye(benchRef.current?.querySelector('[data-testid="tool-result"]') ?? null);
  }, [toolStatus, bringIntoEye]);

  const canWork = tool !== null && toolInput.trim().length >= 2 && toolStatus !== "working" && !hasPendingAttachments(attachments);
  const work = () => {
    const carried = attachments.length > 0 ? attachments : undefined;
    setAttachments([]);
    void workTool(carried);
  };
  const spoken = toolResult ? [toolResult.title, ...toolResult.lines.map((l) => l.text)].filter(Boolean).join(". ") : "";

  return (
    <div className="in-instruments" data-testid="tool-wall" data-station="instruments">
      <div className="in-rack" role="radiogroup" aria-label={t("Instruments")} data-testid="tool-chips">
        {inventTools.map((x, i) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={x.id === toolId}
            className="in-inst"
            data-i={i}
            data-testid={`tool-chip-${x.id}`}
            onClick={() => {
              setToolId(x.id);
              window.requestAnimationFrame(() => bringIntoEye(benchRef.current));
            }}
          >
            <span className="in-inst__mark" aria-hidden="true">
              {x.emoji}
            </span>
            <span className="in-inst__name">{t(x.name)}</span>
            <span className="in-inst__whisper">{t(x.whisper)}</span>
          </button>
        ))}
      </div>
      <div className="in-workbench" data-testid="tool-workbench" ref={benchRef}>
        {tool ? (
          <>
            <h3 className="in-h">{t(tool.name)}</h3>
            <label htmlFor="in-tool-input" className="in-label">
              {t(tool.bring)}
            </label>
            <textarea
              id="in-tool-input"
              value={toolInput}
              onChange={(e) => setToolInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && canWork) {
                  e.preventDefault();
                  work();
                }
              }}
              rows={3}
              maxLength={800}
              data-testid="tool-input"
              placeholder={t("Set it on the bench — plainly, as it came to you…")}
              className="in-field"
            />
            <div className="in-extras">
              <AttachmentChips attachments={attachments} onRemove={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))} />
              <ChatInputExtras scope="forge" size="2xs" withCall={false} disabled={toolStatus === "working"} attachments={attachments} onAttachmentsChange={setAttachments} />
            </div>
            <button type="button" className="rm-pill in-go" disabled={!canWork} onClick={work} data-testid="work-tool" aria-label={t(tool.action)}>
              <Hammer className="h-4 w-4" aria-hidden="true" />
              {t(tool.action)}
            </button>
            {toolStatus === "working" && (
              <p className="in-working" aria-live="polite" aria-busy="true">
                <WornAccentOrb size={22} />
                {t(toolPhases[phase] ?? toolPhases[0])}
              </p>
            )}
            {toolStatus === "error" && <p className="in-quiet">{toolError ? t(toolError) : t("The bench is still. Try once more.")}</p>}
            {toolStatus === "ready" && toolResult && (
              <section className="in-result" data-testid="tool-result">
                {toolResult.title && <h4>{toolResult.title}</h4>}
                {toolResult.lines.map((l) => (
                  <div key={l.key} className="in-result__line" data-hi={l.highlight ? "true" : undefined}>
                    <p className="in-label">{t(l.key)}</p>
                    <p>{l.text}</p>
                  </div>
                ))}
                <ListenButton text={spoken} cacheKey={`tool-${spoken.length}-${spoken.slice(0, 24)}`} profile={voiceProfile("forge")} />
              </section>
            )}
          </>
        ) : (
          <p className="in-quiet">{t("Choose an instrument and set it to work.")}</p>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- the strike --------------------------------- */

function Dial({ label, options, value, onChange, testId }: { label: string; options: ForgeDialOption[]; value: string; onChange: (id: string) => void; testId: string }) {
  const t = useT();
  return (
    <div className="in-dial">
      <p className="in-label">{label}</p>
      <div role="radiogroup" aria-label={label} data-testid={testId} className="in-dial__opts">
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === value} className="rm-chip" title={t(o.hint)} onClick={() => onChange(o.id)}>
            <span aria-hidden="true">{o.emoji}</span> {t(o.label)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Strike({ asBench }: { asBench: (q: string) => void }) {
  const t = useT();
  const status = useMirror((s) => s.mysteryStatus);
  const dials = useMirror((s) => s.mysteryDials);
  const setDial = useMirror((s) => s.setMysteryDial);
  const strike = useMirror((s) => s.strikeMystery);
  const error = useMirror((s) => s.mysteryError);
  const stream = useMirror((s) => s.mysteryStream);
  const streamName = useMirror((s) => s.mysteryStreamName);
  const mystery = useMirror((s) => s.mystery);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (status !== "forging") return;
    const id = window.setInterval(() => setPhase((p) => (p + 1) % forgePhases.length), 1900);
    return () => window.clearInterval(id);
  }, [status]);
  const spoken = mystery ? [mystery.name, mystery.essence, mystery.purpose, mystery.first_stroke, mystery.whisper].filter(Boolean).join(". ") : "";
  return (
    <div className="in-strike" data-testid="mystery-chamber" data-station="strike" data-status={status}>
      <div className="in-strike__dials">
        <h3 className="in-h">{t("The coil")}</h3>
        <p className="in-lede">{t("Turn the dials and strike — a creation you never asked for climbs out of the arc.")}</p>
        <Dial label={t("What it is")} options={forgeDomains} value={dials.domain} onChange={(id) => setDial("domain", id)} testId="dial-domain" />
        <Dial label={t("How much world")} options={forgeScales} value={dials.scale} onChange={(id) => setDial("scale", id)} testId="dial-scale" />
        <Dial label={t("Which energy")} options={forgeSparks} value={dials.spark} onChange={(id) => setDial("spark", id)} testId="dial-spark" />
        <button type="button" className="rm-pill in-go in-go--strike" disabled={status === "forging"} onClick={() => void strike()} data-testid="strike-forge" aria-label={t("Strike the Forge")}>
          <Flame className="h-4 w-4" aria-hidden="true" />
          {t("Strike the Forge")}
        </button>
      </div>
      <div className="in-strike__reveal" aria-live="polite">
        {status === "forging" && (
          <div data-testid="forge-bench-reveal">
            <p className="in-working">
              <WornAccentOrb size={22} />
              {t(forgePhases[phase] ?? forgePhases[0])}
            </p>
            {streamName && <h4 className="in-name">{streamName}</h4>}
            {stream && <p className="in-prose">{stream}</p>}
          </div>
        )}
        {status === "ready" && mystery && (
          <section className="in-mystery" data-testid="mystery-card">
            <div className="in-mystery__head">
              <SigilForIntent text={mystery.name} size={56} />
              <h4 className="in-name">{mystery.name}</h4>
            </div>
            <div className="in-vellum">
              <InventionDraft form={deriveForm(mystery.name)} accent="var(--scope-a)" seed={mystery.name} />
            </div>
            <p className="in-label">{t("What it is")}</p>
            <p className="in-prose">{mystery.essence}</p>
            {mystery.purpose && (
              <>
                <p className="in-label">{t("What it changes")}</p>
                <p className="in-prose">{mystery.purpose}</p>
              </>
            )}
            <p className="in-label">{t("The first stroke")}</p>
            <p className="in-prose in-prose--hi">{mystery.first_stroke}</p>
            {mystery.whisper && <p className="in-whisper">“{mystery.whisper}”</p>}
            <div className="in-actions">
              <button
                type="button"
                className="rm-pill"
                data-testid="ask-forge-about"
                onClick={() => asBench(t("Speak with me about {name} — what would making it truly take?", { name: mystery.name }))}
              >
                <Feather className="h-4 w-4" aria-hidden="true" />
                {t("Take it to the bench")}
              </button>
              <button type="button" className="rm-pill" data-testid="forge-another" onClick={() => void strike()}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t("Strike again")}
              </button>
              <ListenButton text={spoken} cacheKey={`mystery-${mystery.name}`} profile={voiceProfile("forge")} />
            </div>
          </section>
        )}
        {(status === "idle" || status === "error") && (
          <div className="in-coil">
            <svg viewBox="0 0 120 180" role="img" aria-label={t("A coil, waiting")}>
              <path d="M60 12v30" />
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <ellipse key={i} cx="60" cy={52 + i * 15} rx={30 - i * 1.2} ry="6" />
              ))}
              <path d="M60 158v14" />
            </svg>
            <p className="in-quiet">{status === "error" && error ? t(error) : t("The coil is charged. The Forge is waiting.")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- the room --------------------------------- */

export function InventLab() {
  const room = useSimpleRoom(INVENT_CONFIG);
  const { t, thread, busy, send, clear, lastDone, publishTurn, setPublishTurn } = room;
  const [station, setStation] = useState<Station>("bench");
  const mysteryStatus = useMirror((s) => s.mysteryStatus);
  const toolStatus = useMirror((s) => s.toolStatus);
  const strikeMystery = useMirror((s) => s.strikeMystery);
  const branchSeed = useMirror((s) => s.branchCreationSeed);
  const setBranchCreationSeed = useMirror((s) => s.setBranchCreationSeed);
  const seeded = useRef(false);

  /* a creation chip of the living tree arrives here: the coil is struck with the branch's own words */
  useEffect(() => {
    if (seeded.current || !branchSeed || branchSeed.kind !== "invent") return;
    seeded.current = true;
    const topic = branchSeed.topic;
    const id = window.setTimeout(() => {
      setBranchCreationSeed(null);
      setStation("strike");
      void strikeMystery(topic);
    }, 80);
    return () => window.clearTimeout(id);
  }, [branchSeed, setBranchCreationSeed, strikeMystery]);

  const go = useCallback((s: Station) => setStation(s), []);

  /* a plate of the blueprints is opened on the bench, scrolled to */
  const openPlate = useCallback(
    (n: number) => {
      go("bench");
      window.setTimeout(() => document.getElementById(`in-plate-${n}`)?.scrollIntoView({ block: "start", behavior: "auto" }), 60);
    },
    [go]
  );
  const toBench = useCallback(
    (q: string) => {
      go("bench");
      void send(q);
    },
    [go, send]
  );

  const hasWork = thread.length > 0;
  usePublishActions("invent", {
    bench: { run: () => go("bench"), active: station === "bench" },
    archive: { run: () => go("blueprints"), active: station === "blueprints", disabled: !hasWork },
    instruments: { run: () => go("instruments"), active: station === "instruments", busy: toolStatus === "working" },
    strike: { run: () => go("strike"), active: station === "strike", busy: mysteryStatus === "forging" },
    publish: INVENT_CONFIG.publish ? { run: () => { if (lastDone) setPublishTurn(lastDone); }, disabled: !lastDone || busy } : null,
    fresh: { run: () => { clear(); go("bench"); }, disabled: !hasWork || busy },
  });

  return (
    <div className="in-root" data-crystal-room="invent" data-station={station} data-testid="invent-lab">
      <header className="in-head">
        <h3 data-testid="in-station">
          {station === "bench" ? t("The bench") : station === "blueprints" ? t("Blueprints") : station === "instruments" ? t("Instruments") : t("The coil")}
        </h3>
        <p>{station === "bench" ? t(INVENT_CONFIG.spiritKey) : station === "blueprints" ? t("Your plates, on this device.") : station === "instruments" ? t("One honest input in, one gift out.") : t("Dials, a strike, and a creation.")}</p>
      </header>
      <div className="in-body" data-testid={station === "bench" ? undefined : "in-body"}>
        {station === "bench" && <Bench room={room} />}
        {station === "blueprints" && (
          <div className="in-scroll">
            <Blueprints room={room} open={openPlate} />
          </div>
        )}
        {station === "instruments" && (
          <div className="in-scroll">
            <Instruments />
          </div>
        )}
        {station === "strike" && (
          <div className="in-scroll">
            <Strike asBench={toBench} />
          </div>
        )}
      </div>
      <PublishToGathering
        open={publishTurn !== null}
        onClose={() => setPublishTurn(null)}
        payload={
          publishTurn && INVENT_CONFIG.publish
            ? {
                sourcePortal: INVENT_CONFIG.publish.portal,
                recentSector: INVENT_CONFIG.publish.sector,
                titleHint: publishTurn.q.slice(0, 120),
                suggestedTitle: publishTurn.q.slice(0, 140),
                preview: publishTurn.a.slice(0, 4000),
                cover: publishTurn.imageUrl ?? null,
                refUrl: publishTurn.imageUrl ?? null,
                generic: INVENT_CONFIG.publish.generic,
                contentTypeLabel: INVENT_CONFIG.publish.typeLabel,
              }
            : null
        }
      />
    </div>
  );
}

/* the workspace's door: inside the invent crystal the laboratory stands; outside it (the mosaic
   rested, a plain tab) the same room engine keeps its simple conversation form */
export function InventRoom() {
  const kit = useCrystalKit();
  return kit === "invent" ? <InventLab /> : <ConversationRoom />;
}

export default InventRoom;
