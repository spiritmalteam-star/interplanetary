"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Check, Copy, Eraser, Feather, Gem } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { useCrystalKit } from "@/lib/mirror/crystal-context";
import { usePublishActions } from "@/lib/mirror/workspace-actions";
import { speakReplyGift } from "@/lib/speak-client";
import { WornAccentOrb } from "@/components/ui/intelligence-orb";
import { ListenButton } from "@/components/mirror/ListenButton";
import { voiceProfile } from "@/lib/voice-profiles";
import PublishToGathering from "@/components/gathering/PublishToGathering";
import { ARTX_CONFIG, ArtXRoom as ConversationRoom, useSimpleRoom, type RoomTurn, type SimpleRoomConfig } from "@/components/mirror/SimpleMirrorRoom";

/* THE ATELIER — ArtX in the dream world's own light.

   Six windows, hung like framed studies along a picture rail (the crystal's six stones), are the atelier's six
   real ways of making — the same six the atelier's intelligence (/api/artx) has always spoken through:

     Planetary canvases    the palettes, weathers and lights of other worlds
     Inner gallery         the visitor's own symbols, dreams and series
     Living light          bioluminescence, cymatics, gardens as paintings
     Impossible media      materials that do not exist — and their honest earthly cousins
     Higher forms          four-space sculpture and non-Euclidean rooms
     Thresholds            art made across the veil

   Choosing a window is choosing the voice the atelier answers in. The studies it writes stand as sheets on one
   quiet, wide reading column (verse keeps its line breaks), each one a thing the visitor can carry to the hall,
   listen to, or copy. The atelier's own library keeping (/api/artx saves every study) is untouched. */

type WindowId = "planetary" | "inner" | "livinglight" | "xenomedia" | "multi" | "interdimensional";

interface AtelierWindow {
  id: WindowId;
  title: string;
  spirit: string;
  seeds: string[];
}

const WINDOWS: AtelierWindow[] = [
  {
    id: "planetary",
    title: "Planetary canvases",
    spirit: "Art made between worlds — the palettes, weathers and lights of other planets, landed on real technique.",
    seeds: [
      "Paint a dawn under a binary sun — which pigments would hold it?",
      "Give me a palette from a rust-wind desert world",
      "How would I draw amber gas-giant haze with soft pastels?",
    ],
  },
  {
    id: "inner",
    title: "The inner gallery",
    spirit: "Your own symbols, dreams and recurring images, grown into a body of work.",
    seeds: [
      "Turn my recurring dream of a staircase into a series plan",
      "Help me build a private palette from the colours I dream in",
      "Give me a sketchbook ritual I can keep for a month",
    ],
  },
  {
    id: "livinglight",
    title: "Living light & sound",
    spirit: "Art that breathes — bioluminescence, cymatics, wind, moss and gardens.",
    seeds: [
      "How do I make a cymatic figure with a speaker and salt?",
      "Plan a garden as a painting for a small balcony",
      "Design a moss wall that glows at dusk",
    ],
  },
  {
    id: "xenomedia",
    title: "Impossible media",
    spirit: "Materials that do not exist here — each with its imaginary physics and its honest earthly cousin.",
    seeds: [
      "Invent a pigment ground from weather — and tell me its earthly cousin",
      "What would gravity-ink be, and how could I imitate it?",
      "A fourth primary colour — what would I paint first?",
    ],
  },
  {
    id: "multi",
    title: "Higher forms",
    spirit: "Art beyond the three visible axes — four-space sculpture, time-woven canvases, hyperbolic gardens.",
    seeds: [
      "Show me how to draw a tesseract's shadow by hand",
      "Plan a small sculpture that reads differently from every side",
      "Design a hyperbolic garden I could crochet",
    ],
  },
  {
    id: "interdimensional",
    title: "Thresholds",
    spirit: "Art made across the veil — liminal light, presence without a face, dream interfaces.",
    seeds: [
      "Compose an installation about a doorway that is never quite open",
      "How do I light a room so it feels inhabited by no one?",
      "Write an artist statement for a piece about the veil",
    ],
  },
];

const byId = (id: string | undefined): AtelierWindow | undefined => WINDOWS.find((w) => w.id === id);

/* a study: the question, the answer as verse-faithful paragraphs, and the three things a finished study can do */
function Study({
  turn,
  last,
  busy,
  proceed,
  onProceed,
  onCarry,
}: {
  turn: RoomTurn;
  last: boolean;
  busy: boolean;
  proceed: string[];
  onProceed: (q: string) => void;
  onCarry: (turn: RoomTurn) => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const paras = useMemo(() => turn.a.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean), [turn.a]);
  const win = byId(turn.tag);
  const done = !turn.loading && !turn.failed && turn.a.trim().length > 0;
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(turn.a);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the clipboard is closed — nothing to carry */
    }
  }, [turn.a]);
  return (
    <article className="at-study" data-testid="at-study" data-window={turn.tag} data-failed={turn.failed ? "true" : undefined}>
      <header className="at-study__head">
        {win && <span className="at-study__win">{t(win.title)}</span>}
        <p className="at-study__brief">{turn.q}</p>
      </header>
      {turn.loading ? (
        <p className="at-wait" aria-live="polite">
          <WornAccentOrb size={22} />
          {t("The atelier is mixing light")}
        </p>
      ) : turn.failed ? (
        <p className="at-err" role="alert">
          {turn.a}
        </p>
      ) : (
        <div className="at-study__body" data-testid="at-study-body">
          {paras.map((p, i) => (
            <p key={i} className={i === 0 ? "at-line at-line--first" : "at-line"}>
              {p}
            </p>
          ))}
        </div>
      )}
      {done && (
        <div className="at-actions" data-testid="at-actions">
          <button type="button" className="rm-pill" data-testid="at-carry" onClick={() => onCarry(turn)}>
            <Gem className="h-4 w-4" aria-hidden="true" />
            {t("Carry to the hall")}
          </button>
          <ListenButton text={turn.a} cacheKey={`atelier-${turn.a.length}-${turn.a.slice(0, 24)}`} profile={voiceProfile("artx")} />
          <button type="button" className="rm-pill" data-testid="at-copy" onClick={() => void copy()}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? t("Copied") : t("Copy")}
          </button>
        </div>
      )}
      {done && last && !busy && (
        <div className="at-next" data-testid="simple-room-proceed">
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

export function ArtXAtelier() {
  const [win, setWin] = useState<WindowId>("planetary");
  const winRef = useRef<WindowId>(win);
  winRef.current = win;

  /* the atelier's own door to its intelligence — the six windows speak through /api/artx, as ever */
  const config = useMemo<SimpleRoomConfig>(
    () => ({
      ...ARTX_CONFIG,
      ask: (q, thread, language) =>
        speakReplyGift(
          "/api/artx",
          {
            query: q,
            language,
            window: winRef.current,
            depth: useMirror.getState().sendDepth(),
            history: thread.slice(-6).flatMap((turn) => [
              { role: "visitor", text: turn.q },
              { role: "ax", text: turn.a },
            ]),
            walk: [],
          },
          "reply",
          "The atelier is momentarily quiet. Rest, then reach again."
        ),
    }),
    []
  );
  const room = useSimpleRoom(config);
  const { t, thread, draft, setDraft, busy, send, clear, empty, proceedRow, publishTurn, setPublishTurn, bodyRef } = room;
  const current = byId(win) ?? WINDOWS[0];

  const speak = useCallback((q: string) => void send(q, winRef.current), [send]);

  const hands: Record<string, { run: () => void; active: boolean; busy: boolean }> = {};
  for (const w of WINDOWS) hands[w.id] = { run: () => setWin(w.id), active: win === w.id, busy: busy && win === w.id };
  usePublishActions("indream", hands);

  return (
    <div className="at-root" data-crystal-room="indream" data-window={win} data-testid="atelier">
      <header className="at-head">
        <p className="at-eyebrow">{t("ArtX · the atelier of visions")}</p>
        <h3 data-testid="at-window">{t(current.title)}</h3>
        <p className="at-spirit">{t(current.spirit)}</p>
        {!empty && (
          <button type="button" className="rm-pill rm-pill--icon at-clear" data-testid="at-clear" onClick={clear} disabled={busy} aria-label={t("Begin a fresh study")} title={t("Begin a fresh study")}>
            <Eraser className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </header>
      <div className="at-scroll" ref={bodyRef} data-testid="simple-room-thread">
        {empty ? (
          <div className="at-invite" data-testid="at-invite">
            <svg className="at-invite__easel" viewBox="0 0 120 140" aria-hidden="true">
              <rect x="32" y="16" width="56" height="64" rx="3" />
              <path d="M60 16V6M38 80 24 134M82 80l14 54M60 80v54M44 104h32" />
              <path d="M48 62c8-16 14-4 22-18" className="at-invite__stroke" />
              <circle cx="78" cy="30" r="4" className="at-invite__stroke" />
            </svg>
            <p className="at-lede">{t("Choose a window on the rail above, then speak what you wish to make.")}</p>
            <div className="at-sparks" role="group" aria-label={t("Studies to begin from")}>
              {current.seeds.map((seed) => (
                <button key={seed} type="button" className="rm-chip" data-testid="simple-room-seed" onClick={() => speak(seed)}>
                  <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(seed)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="at-page">
            {thread.map((turn, i) => (
              <Study
                key={`${i}-${turn.q.slice(0, 24)}`}
                turn={turn}
                last={i === thread.length - 1}
                busy={busy}
                proceed={ARTX_CONFIG.proceed}
                onProceed={speak}
                onCarry={setPublishTurn}
              />
            ))}
          </div>
        )}
      </div>
      <form
        className="at-compose"
        onSubmit={(e) => {
          e.preventDefault();
          speak(draft);
        }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              speak(draft);
            }
          }}
          rows={1}
          placeholder={t(ARTX_CONFIG.placeholderKey)}
          aria-label={t(ARTX_CONFIG.placeholderKey)}
          data-testid="simple-room-input"
        />
        <button type="submit" className="at-send" disabled={busy || !draft.trim()} aria-label={t("Send")} title={t("Send")} data-testid="simple-room-send">
          <Feather className="h-5 w-5" aria-hidden="true" />
        </button>
      </form>
      <PublishToGathering
        open={publishTurn !== null}
        onClose={() => setPublishTurn(null)}
        payload={
          publishTurn && ARTX_CONFIG.publish
            ? {
                sourcePortal: ARTX_CONFIG.publish.portal,
                recentSector: ARTX_CONFIG.publish.sector,
                titleHint: publishTurn.q.slice(0, 120),
                suggestedTitle: publishTurn.q.slice(0, 140),
                preview: publishTurn.a.slice(0, 4000),
                cover: publishTurn.imageUrl ?? null,
                refUrl: publishTurn.imageUrl ?? null,
                generic: ARTX_CONFIG.publish.generic,
                contentTypeLabel: ARTX_CONFIG.publish.typeLabel,
              }
            : null
        }
      />
    </div>
  );
}

/* the workspace's door: inside the atelier crystal the atelier stands; outside it (the mosaic rested, a plain tab) the same
   room engine keeps its simple conversation form */
export function ArtXRoom() {
  const kit = useCrystalKit();
  return kit === "indream" ? <ArtXAtelier /> : <ConversationRoom />;
}

export default ArtXRoom;
