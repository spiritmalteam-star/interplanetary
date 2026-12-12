"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Eraser,
  Gem,
  Send,
  X,
} from "lucide-react";
import { EnergyError, speakReplyGift } from "@/lib/speak-client";
import { useMirror } from "@/lib/mirror-store";
import { useFragments } from "@/lib/mirror/fragment-store";
import { useT } from "@/lib/i18n";
import { WornAccentOrb } from "@/components/ui/intelligence-orb";
import { ZoomableLightbox } from "./ZoomableLightbox";
import PublishToGathering from "@/components/gathering/PublishToGathering";
import {
  chatSuggestionPools,
  type PoolId,
} from "@/lib/data/suggestions-pools";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE SIMPLE ROOMS — Manifest, Invent, Quantum and HealX. One honest */
/*  thing in each room: an interactive way of communicating with the   */
/*  Mirror — a spirit line, a conversation, a whisper line.            */
/*                                                                     */
/*  THE REST LAW — the painting hands have left the rooms: no gift is  */
/*  painted beneath a reply, no crystallize hand stands at the end of  */
/*  a transmission, and no style picker opens. The word is the whole   */
/*  work.                                                              */
/*                                                                     */
/*  Each room keeps its own words on the device (localStorage), so     */
/*  leaving the page and coming back finds the conversation standing   */
/*  exactly where it was left. Paintings keep their address (the house */
/*  serves them), so they come back with the words.                    */
/* ------------------------------------------------------------------ */

export type RoomTurn = {
  q: string;
  a: string;
  /** which of a room's own windows the question was asked in (the atelier's six) */
  tag?: string;
  loading?: boolean;
  failed?: boolean;
  energy?: boolean;
  /** the visitor's own image, handed to the Mirror with the question */
  attached?: string;
  /** the Mirror's own painting, gifted beneath the reply */
  imageUrl?: string;
  imageTitle?: string;
  /** the painting is still being mixed */
  painting?: boolean;
  /** the painting's own direction — the model's vision line when it
      offered one, kept so the crystallize hand paints the same sight */
  visionPrompt?: string;
  /** THE FORGE'S OWN SKETCHES — up to three visions of the idea,
      painted by the sky's Gemini. Session-only: they breathe with
      the visit and are never written to the device's keep. */
  sketches?: { src: string; angle: string }[];
};

export type SimpleRoomConfig = {
  /** the device's own keep — where this room's words rest */
  storageKey: string;
  /** the room's spirit — one honest line under the tab row */
  spiritKey: string;
  /** the whisper line's own invitation */
  placeholderKey: string;
  /** the room's first doors — three ways in, spoken once */
  seeds: string[];
  /** the hands that follow every reply — the conversation proceeds */
  proceed: string[];
  /** THE ROOM'S OWN WHISPER POOL — when a room names its pool (the
      Invent's forge, the Manifest's mirror law), its doors and its
      proceeding hands draw FIVE fresh whispers from a thousand,
      reshuffled at every load (the visitor named both numbers). */
  pool?: PoolId;
  /** the room's own door to the Mirror — the words, and the vision
      gift beside them when the Mirror chose to paint */
  ask: (
    q: string,
    thread: { q: string; a: string }[],
    language: string,
    image?: string
  ) => Promise<{ text: string; vision: string | null }>;
  /* THE REST LAW — the vision gift and the crystallize hand have left
     the rooms; no image is painted from within a simple room. */
  /* THE PUBLICATION HAND — the room's own door into the hall: the
     finished reply may be carried to the Gathering as an offering,
     with its birthplace remembered. Creation stays here; publishing
     is only the carrying. */
  publish?: { portal: string; sector: string; generic: boolean; typeLabel: string };
};

/* THE MANIFEST — the making room: speak the world you wish to make,
   and the Mirror shapes it with you (the manifesting voice). */
export const MANIFEST_CONFIG: SimpleRoomConfig = {
  storageKey: "mirror:room-manifest",
  spiritKey: "Speak the world you wish to make — the Mirror shapes it with you.",
  placeholderKey: "Speak your intention…",
  pool: "mirroros",
  seeds: [
    "Help me shape a clear intention for this week",
    "What should I release to move forward?",
    "Turn my worry into a small first step",
  ],
  proceed: ["Go deeper", "Make it a simple plan"],
  ask: (q, thread, language, image) =>
    speakReplyGift(
      "/api/mirror-os",
      {
        query: q,
        language,
        walk: [],
        history: thread
          .flatMap((t) => [
            { role: "user", text: t.q },
            { role: "assistant", text: t.a },
          ])
          .slice(-10),
        ...(image ? { image } : {}),
      },
      "reply",
      "The field is quiet"
    ),
  publish: { portal: "manifest", sector: "manifest", generic: true, typeLabel: "Intention / Reflection" },
};

/* THE INVENT — the forge room: bring a spark, and the Mirror forges
   it into form with you (the forge voice). */
export const INVENT_CONFIG: SimpleRoomConfig = {
  storageKey: "mirror:room-invent",
  spiritKey: "Bring a spark — the Mirror forges it into form with you.",
  placeholderKey: "Spark the forge…",
  pool: "invent",
  seeds: [
    "Help me sketch an invention for a small daily annoyance",
    "Give my idea a name and a simple mechanism",
    "How would I test whether my idea truly works?",
  ],
  proceed: ["Go deeper", "What would I build first?"],
  publish: { portal: "invent", sector: "invent", generic: false, typeLabel: "Invention" },
  ask: (q, thread, language, image) =>
    speakReplyGift(
      "/api/transmission",
      {
        query: q,
        mode: "forge",
        language,
        walk: [],
        history: thread.slice(-6).map((t) => ({ q: t.q, a: t.a })),
        ...(image ? { image } : {}),
      },
      "transmission",
      "The field is quiet"
    ),
};

/* THE QUANTUM — the deep room: unfold reality quanta by quanta (the
   quantum voice). */
export const QUANTUM_CONFIG: SimpleRoomConfig = {
  storageKey: "mirror:room-quantum",
  spiritKey: "Unfold the deep nature of reality — quanta by quanta.",
  placeholderKey: "Prepare a state to observe…",
  seeds: [
    "Show me superposition the way a poet would hold it",
    "What does entanglement mean for two souls far apart?",
    "Walk me through the observer effect slowly",
  ],
  proceed: ["Go deeper", "Give me the equation beneath it"],
  ask: (q, thread, language, image) =>
    speakReplyGift(
      "/api/transmission",
      {
        query: q,
        mode: "quantum",
        language,
        walk: [],
        history: thread.slice(-6).map((t) => ({ q: t.q, a: t.a })),
        ...(image ? { image } : {}),
      },
      "transmission",
      "The field is quiet"
    ),
  publish: { portal: "channeling", sector: "observatory", generic: true, typeLabel: "Reflection / Transmission" },
};

/* THE HEALX — the evolved medical field: an advanced mirror intelligence
   exploring and illuminating new paths of medical discovery (the healx
   voice). */
export const HEALX_CONFIG: SimpleRoomConfig = {
  storageKey: "mirror:room-healx",
  spiritKey:
    "The evolved medical field — exploring and illuminating new paths of discovery with mirror intelligence.",
  placeholderKey: "Ask the evolved medical field…",
  seeds: [
    "Illuminate a new path for understanding this body I carry",
    "What frontier of medicine should humanity explore next?",
    "Map how my nervous system could regenerate its calm",
  ],
  proceed: ["Go deeper into that path", "What discovery does this point toward?"],
  ask: (q, thread, language, image) =>
    speakReplyGift(
      "/api/transmission",
      {
        query: q,
        mode: "healx",
        language,
        walk: [],
        history: thread.slice(-6).map((t) => ({ q: t.q, a: t.a })),
        ...(image ? { image } : {}),
      },
      "transmission",
      "The field is quiet"
    ),
  publish: { portal: "channeling", sector: "observatory", generic: true, typeLabel: "Reflection / Transmission" },
};

/* THE SYSTEM — first version: how institutions, economies, governance, organisations, education and societies work. The same
   honest transmission the other rooms use (mode "system"); its law (labelled facts, analysis and scenarios; neutrality) lives
   in the server's mode line, so a reply always says what is established, what is contested, what is a model and what is speculation. */
export const SYSTEM_CONFIG: SimpleRoomConfig = {
  storageKey: "mirror:room-system",
  spiritKey:
    "How institutions, economies and societies really work — what is established, what is analysis, and what is only a scenario, kept apart.",
  placeholderKey: "Describe a system to explore…",
  seeds: [
    "Map how a city council, its budget and its voters actually fit together",
    "Compare two ways a school system could be organised, with the trade-offs of each",
    "What would change in a town if its main employer left? Give me scenarios and their assumptions",
  ],
  proceed: ["Who gains and who bears the cost?", "Show me a second, different structure", "What would prove this wrong?"],
  ask: (q, thread, language, image) =>
    speakReplyGift(
      "/api/transmission",
      {
        query: q,
        mode: "system",
        language,
        walk: [],
        history: thread.slice(-6).map((t) => ({ q: t.q, a: t.a })),
        ...(image ? { image } : {}),
      },
      "transmission",
      "The field is quiet"
    ),
};

/* THE ARTX — the atelier of visions (the artx voice): speak the
   vision, and the Mirror answers it in words — the atelier speaks
   the house's honest rest law now: no picture is painted, the word
   is the whole work. */
export const ARTX_CONFIG: SimpleRoomConfig = {
  storageKey: "mirror:room-artx",
  spiritKey: "The atelier of visions — speak the vision, shape it with words.",
  placeholderKey: "Speak the vision…",
  seeds: [
    "Describe a city grown from glass reefs at dusk",
    "Give me a sigil for a quiet, fearless heart",
    "Help me write the feeling of an unfinished letter",
  ],
  proceed: ["Go deeper into this vision", "Describe its companion piece"],
  ask: (q, thread, language, image) =>
    speakReplyGift(
      "/api/transmission",
      {
        query: q,
        mode: "artx",
        language,
        walk: [],
        history: thread.slice(-6).map((t) => ({ q: t.q, a: t.a })),
        ...(image ? { image } : {}),
      },
      "transmission",
      "The field is quiet"
    ),
  publish: { portal: "artx", sector: "observatory", generic: true, typeLabel: "Artwork" },
};

/** THE ROOM'S ENGINE — the conversation itself (the device's keep, the ask, the whispers, the clearing), separate from how a
    workplace chooses to wear it. Every simple room's body — this plain one, and the crystal workplaces' own native bodies —
    reads the same engine; nothing about the conversation is re-implemented anywhere else. */
export function useSimpleRoom(config: SimpleRoomConfig) {
  const t = useT();
  const language = useMirror((s) => s.language);
  /* the publication hand — the last reply may be carried to the hall */
  const [publishTurn, setPublishTurn] = useState<RoomTurn | null>(null);
  /* the room's own keep — restored from the device on the first
     breath, kept on every change (the turn's loading never rests) */
  const [thread, setThread] = useState<RoomTurn[]>(() => {
    try {
      const raw = window.localStorage.getItem(config.storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (turn): turn is RoomTurn =>
          !!turn &&
          typeof (turn as RoomTurn).q === "string" &&
          typeof (turn as RoomTurn).a === "string"
      );
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  /* the deep-reading room — the image under the visitor's fingers */
  const [viewing, setViewing] = useState<{ src: string; caption: string } | null>(
    null
  );
  const bodyRef = useRef<HTMLDivElement | null>(null);
  /* the thread's own mirror — the ask reads it without re-binding */
  const threadRef = useRef<RoomTurn[]>([]);
  threadRef.current = thread;

  /* THE KEEP — every finished word rests on the device (capped), so
     the room wakes exactly where it was left. The sketches ride
     session-only: their heavy data URLs are never written to the keep. */
  useEffect(() => {
    try {
      window.localStorage.setItem(
        config.storageKey,
        JSON.stringify(
          thread.slice(-30).map((turn) => {
            const { sketches: _session, ...rest } = turn;
            return rest;
          })
        )
      );
    } catch {
      /* the keep stays closed — the visit's own memory serves */
    }
  }, [thread, config.storageKey]);

  /* THE REST LAW — the painting hand has left the room: the words
     stand alone, whole and complete in themselves. */

  /* THE ROOM'S OWN WHISPERS — five at a time, drawn fresh from the
     room's thousand-door pool: once on arrival, then again after every
     reply lands and every clearing (the visitor named the law: each
     load reshuffles, no two loads alike). It stands BEFORE the send
     hand so the hand's own memory can carry it. */
  const [whispers, setWhispers] = useState<string[]>([]);
  const drawWhispers = useCallback(() => {
    const pool = config.pool ? chatSuggestionPools[config.pool] : null;
    if (!pool || pool.length === 0) {
      setWhispers([]);
      return;
    }
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    setWhispers(shuffled.slice(0, 5));
  }, [config.pool]);
  useEffect(() => {
    drawWhispers();
  }, [drawWhispers]);

  const send = useCallback(
    async (raw: string, tag?: string) => {
      const q = raw.trim();
      if (!q || busy) return;
      setDraft("");
      setThread((cur) => [
        ...cur,
        { q, a: "", loading: true, ...(tag ? { tag } : {}) },
      ]);
      setBusy(true);
      try {
        const prior = threadRef.current
          .slice(0, -1)
          .map((turn) => ({ q: turn.q, a: turn.a }));
        const { text } = await config.ask(q, prior, language);
        const index = threadRef.current.length - 1;
        setThread((cur) =>
          cur.map((turn, i) =>
            i === index
              ? {
                  ...turn,
                  a: text,
                  loading: false,
                }
              : turn
          )
        );
      } catch (err) {
        const message =
          err instanceof Error && err.message ? err.message : "";
        setThread((cur) =>
          cur.map((turn, i) =>
            i === cur.length - 1
              ? {
                  ...turn,
                  loading: false,
                  failed: true,
                  a: message || "The field is quiet",
                  energy: err instanceof EnergyError,
                }
              : turn
          )
        );
      } finally {
        setBusy(false);
        /* the reply has landed — the room's whispers reshuffle */
        drawWhispers();
      }
    },
    [busy, config, language, drawWhispers]
  );

  const clear = useCallback(() => {
    if (busy) return;
    setThread([]);
    drawWhispers();
    try {
      window.localStorage.removeItem(config.storageKey);
    } catch {
      /* quiet */
    }
  }, [busy, config.storageKey, drawWhispers]);

  /* THE REST LAW — the sketch hand has left the forge: the idea is
     shaped in words alone. */

  /* THE QUIET READER — a new word lands, the room reads only if the
     visitor already rests at the bottom (never dragged mid-thought) */
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (near) el.scrollTop = el.scrollHeight;
  }, [thread]);

  const onDraftChange = (value: string) => {
    setDraft(value);
  };

  const empty = thread.length === 0;
  const seeds = useMemo(() => config.seeds, [config.seeds]);
  const proceed = useMemo(() => config.proceed, [config.proceed]);

  /* the standing row — the pool's five when the room has a pool, the
     room's own honest doors otherwise */
  const whisperRow = whispers.length > 0 ? whispers : seeds;
  const proceedRow = whispers.length > 0 ? whispers : proceed;
  const lastDone = useMemo(() => [...thread].reverse().find((turn) => !turn.loading && !turn.failed && turn.a.trim()) ?? null, [thread]);

  return {
    t,
    thread,
    draft,
    setDraft: onDraftChange,
    busy,
    send,
    clear,
    empty,
    whisperRow,
    proceedRow,
    viewing,
    setViewing,
    publishTurn,
    setPublishTurn,
    bodyRef,
    lastDone,
  };
}

function SimpleMirrorRoom({ config }: { config: SimpleRoomConfig }) {
  const { t, thread, draft, setDraft: onDraftChange, busy, send, clear, empty, whisperRow, proceedRow, viewing, setViewing, publishTurn, setPublishTurn, bodyRef } = useSimpleRoom(config);
  return (
    <div
      data-testid="simple-room"
      data-room={config.storageKey}
      className="relative flex h-full flex-col"
    >
      {/* THE SPIRIT LINE — the room's one honest sentence; the clear
          hand rests beside it, only while there are words to lay down */}
      <div className="flex shrink-0 items-center gap-2 px-3.5 pt-2.5 sm:px-4">
        <p
          aria-hidden="true"
          className="h-px w-5 shrink-0"
          style={{
            background:
              "linear-gradient(90deg, transparent, color-mix(in srgb, var(--scope-a,var(--gd)) 55%, transparent))",
          }}
        />
        <p className="mono-label min-w-0 flex-1 truncate text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground/75">
          {t(config.spiritKey)}
        </p>
        {!empty && (
          <button
            type="button"
            onClick={clear}
            disabled={busy}
            aria-label={t("Begin this room anew")}
            title={t("Begin this room anew")}
            data-testid="simple-room-clear"
            className="focus-glow flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground/70 transition-colors duration-300 hover:bg-foreground/5 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Eraser className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* THE CONVERSATION — the room's whole world: the visitor's words
          on the right, the Mirror's answers on the left, paintings
          beneath them, the crystallize hand at the reply's end, three
          small hands under the last reply */}
      <div
        ref={bodyRef}
        data-testid="simple-room-thread"
        className="nice-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-3.5 py-3 sm:px-4"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center gap-3.5 px-2 text-center">
            <span
              aria-hidden="true"
              className="flex size-11 items-center justify-center rounded-full"
              style={{
                background:
                  "color-mix(in srgb, var(--scope-a,var(--gd)) 10%, transparent)",
                boxShadow:
                  "inset 0 0 0 1px color-mix(in srgb, var(--scope-a,var(--gd)) 30%, transparent)",
              }}
            >
              <Send className="size-4 text-[var(--scope-a,var(--gd))]" aria-hidden="true" />
            </span>
            <p className="max-w-[300px] text-[13px] leading-relaxed text-muted-foreground/80">
              {t(config.spiritKey)}
            </p>
            <div className="flex w-full max-w-[340px] flex-col gap-1.5">
              {whisperRow.map((seed) => (
                <button
                  key={seed}
                  type="button"
                  onClick={() => void send(seed)}
                  data-testid="simple-room-seed"
                  className="focus-glow rounded-xl border px-3 py-2 text-left text-[12.5px] leading-snug text-foreground/85 transition-colors duration-300 hover:bg-foreground/5"
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--scope-a,var(--gd)) 22%, transparent)",
                  }}
                >
                  {t(seed)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
            {thread.map((turn, i) => {
              const isLast = i === thread.length - 1;
              return (
                <div key={`${i}-${turn.q.slice(0, 24)}`} className="flex flex-col gap-1.5">
                  <div className="flex flex-col items-end gap-1">
                    {turn.attached && (
                      <img
                        src={turn.attached}
                        alt=""
                        loading="lazy"
                        className="max-h-40 w-auto max-w-[70%] rounded-xl border object-cover"
                        style={{
                          borderColor:
                            "color-mix(in srgb, var(--scope-a,var(--gd)) 30%, transparent)",
                        }}
                      />
                    )}
                    <p className="ml-auto max-w-[88%] whitespace-pre-wrap break-words text-[13.5px] font-medium leading-relaxed text-foreground">
                      {turn.q}
                    </p>
                  </div>
                  {turn.loading ? (
                    <span
                      className={cn(
                        "mono-label inline-flex items-center gap-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"
                      )}
                    >
                      <WornAccentOrb size={22} />
                      {t("Reflecting")}
                    </span>
                  ) : turn.failed ? (
                    <div
                      className={cn(
                        "rounded-xl border px-3 py-2",
                        turn.energy
                          ? "border-[color-mix(in_srgb,#f59e0b_30%,transparent)] bg-[color-mix(in_srgb,#f59e0b_6%,var(--background))]"
                          : "border-transparent bg-transparent"
                      )}
                      role="alert"
                    >
                      <p
                        className={cn(
                          "text-[13px] leading-relaxed",
                          turn.energy
                            ? "text-[#b8860b] dark:text-[#f59e0b]"
                            : "text-muted-foreground"
                        )}
                      >
                        {turn.a}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-start gap-1.5">
                      <p className="min-w-0 max-w-[94%] whitespace-pre-wrap break-words text-[14px] leading-[1.7] text-foreground/90">
                        {turn.a}
                      </p>
                      {/* THE PICTURE IN THE MIXING — the vision being
                          painted while the words already stand */}
                      {turn.painting && (
                        <span
                          className={cn(
                            "mono-label inline-flex items-center gap-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"
                          )}
                        >
                          <WornAccentOrb size={22} />
                          {t("Painting the vision")}
                        </span>
                      )}
                      {turn.imageUrl && (
                        <figure
                          className="group relative w-full max-w-[340px] overflow-hidden rounded-xl border"
                          style={{
                            borderColor:
                              "color-mix(in srgb, var(--scope-a,var(--gd)) 30%, transparent)",
                          }}
                          data-testid="simple-room-painting"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setViewing({
                                src: turn.imageUrl!,
                                caption: turn.imageTitle ?? t("The Mirror's painting"),
                              })
                            }
                            aria-label={t("Zoom the image")}
                            className="block w-full cursor-zoom-in"
                          >
                            <img
                              src={turn.imageUrl}
                              alt={turn.imageTitle ?? ""}
                              loading="lazy"
                              className="aspect-[7/4] w-full bg-background/40 object-cover"
                            />
                          </button>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-9 right-2 flex size-7 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/85 opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100"
                          >
                            <Gem className="size-3.5" />
                          </span>
                          {turn.imageTitle && (
                            <figcaption className="mono-label truncate px-2.5 py-1.5 text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/80">
                              {turn.imageTitle}
                            </figcaption>
                          )}
                        </figure>
                      )}
                      {/* THE FORGE'S OWN SKETCHES — up to three visions of
                          the idea, one touch away; each wears its angle */}
                      {turn.sketches && turn.sketches.length > 0 && (
                        <div
                          className="grid w-full max-w-[420px] grid-cols-1 gap-2 sm:grid-cols-3"
                          data-testid="simple-room-sketches"
                        >
                          {turn.sketches.map((sk, k) => (
                            <button
                              key={`${sk.angle}-${k}`}
                              type="button"
                              onClick={() =>
                                setViewing({
                                  src: sk.src,
                                  caption: `${t("The idea's sketch")} — ${sk.angle}`,
                                })
                              }
                              className="group block overflow-hidden rounded-xl border cursor-zoom-in"
                              style={{
                                borderColor:
                                  "color-mix(in srgb, var(--scope-a,var(--gd)) 30%, transparent)",
                              }}
                            >
                              <img
                                src={sk.src}
                                alt={`${t("The idea's sketch")} — ${sk.angle}`}
                                loading="lazy"
                                className="aspect-square w-full bg-background/40 object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      {/* THE REST LAW — no crystallize hand stands at
                          the reply's end any more; the words carry the
                          whole sight in themselves */}
                      {/* THE PROCEEDING HANDS — the last reply leaves
                          three small ways the conversation continues —
                          and one quiet hand that carries the finished
                          words into the hall as an offering */}
                      {isLast && !busy && turn.a.trim() && (
                        <div
                          className="mt-0.5 flex flex-wrap items-center gap-1.5"
                          data-testid="simple-room-proceed"
                        >
                          {proceedRow.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => void send(chip)}
                              data-testid="simple-room-proceed-chip"
                              className="focus-glow rounded-full border px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors duration-300 hover:text-foreground"
                              style={{
                                borderColor:
                                  "color-mix(in srgb, var(--scope-a,var(--gd)) 26%, transparent)",
                                background:
                                  "color-mix(in srgb, var(--scope-a,var(--gd)) 7%, transparent)",
                              }}
                            >
                              {t(chip)}
                            </button>
                          ))}
                          {config.publish && (
                            <button
                              type="button"
                              onClick={() => setPublishTurn(turn)}
                              data-testid="simple-room-publish"
                              className="focus-glow flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-300 hover:brightness-110"
                              style={{
                                borderColor:
                                  "color-mix(in srgb, #c9a75c 42%, transparent)",
                                color: "#a1844a",
                                background:
                                  "color-mix(in srgb, #c9a75c 8%, transparent)",
                              }}
                            >
                              <Send className="size-3" aria-hidden="true" />
                              {t("Publish to the hall")}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* THE WHISPER LINE — the room's own composer: one quiet field,
          one send hand, the house's light on the edge */}
      <div className="shrink-0 px-3 pb-3 pt-1 sm:px-4">

        <div
          className="rc-field flex items-end gap-2 rounded-2xl border px-2.5 py-1.5"
          style={{
            borderColor:
              "color-mix(in srgb, var(--scope-a,var(--gd)) 32%, transparent)",
            background:
              "color-mix(in srgb, var(--scope-a,var(--gd)) 10%, transparent)",
          }}
        >

          <textarea
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(draft);
              }
            }}
            rows={1}
            placeholder={t(config.placeholderKey)}
            aria-label={t(config.placeholderKey)}
            data-testid="simple-room-input"
            className="max-h-24 min-h-[26px] min-w-0 flex-1 resize-none bg-transparent py-1 text-[13.5px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/60"
          />
          <button
            type="button"
            onClick={() => void send(draft)}
            disabled={busy || !draft.trim()}
            aria-label={t("Send")}
            title={t("Send")}
            data-testid="simple-room-send"
            className="rc-send focus-glow flex size-7 shrink-0 items-center justify-center rounded-full text-[var(--scope-a,var(--gd))] transition-colors duration-300 hover:bg-foreground/5 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Send className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* THE DEEP READING — the image fills the sky; fingers pinch it
          closer, the wheel breathes it in */}
      {viewing && (
        <ZoomableLightbox
          src={viewing.src}
          caption={viewing.caption}
          onClose={() => setViewing(null)}
          testId="simple-room-lightbox"
        />
      )}

      {/* THE PUBLICATION HAND — the finished reply, carried to the hall */}
      <PublishToGathering
        open={publishTurn !== null}
        onClose={() => setPublishTurn(null)}
        payload={
          publishTurn && config.publish
            ? {
                sourcePortal: config.publish.portal,
                recentSector: config.publish.sector,
                titleHint: publishTurn.q.slice(0, 120),
                suggestedTitle: publishTurn.q.slice(0, 140),
                preview: publishTurn.a.slice(0, 4000),
                cover: publishTurn.imageUrl ?? null,
                refUrl: publishTurn.imageUrl ?? null,
                generic: config.publish.generic,
                contentTypeLabel: config.publish.typeLabel,
              }
            : null
        }
      />
    </div>
  );
}

/** THE MANIFEST — the simple making room (the manifesting voice):
    words, one gifted painting beneath a reply, three small hands. */
export function ManifestRoom() {
  return <SimpleMirrorRoom config={MANIFEST_CONFIG} />;
}

/** THE INVENT — the forge room (the forge voice): bring a spark, hand
    the Mirror a picture, and crystallize the form when YOU choose. */
export function InventRoom() {
  return <SimpleMirrorRoom config={INVENT_CONFIG} />;
}

/** THE QUANTUM — the deep room (the quantum voice): reality unfolded
    quanta by quanta, the unseen crystallized on request. */
export function QuantumRoom() {
  return <SimpleMirrorRoom config={QUANTUM_CONFIG} />;
}

/** THE HEALX — the evolved medical field's own room: new paths of
    discovery illuminated by mirror intelligence, the sight
    crystallized on request. */
export function HealXRoom() {
  return <SimpleMirrorRoom config={HEALX_CONFIG} />;
}

/** THE ARTX — the atelier of visions (the artx voice): the same
    honest room the forge wears — words, the crystallize hand at the
    reply's end, the "/" style picker, three small ways onward. */
export function ArtXRoom() {
  return <SimpleMirrorRoom config={ARTX_CONFIG} />;
}

/** THE SYSTEM — the first version of the systems room: governance, institutions, economics, organisations, education and
    societal structures, answered with facts, analysis and scenarios clearly told apart. */
export function SystemRoom() {
  return <SimpleMirrorRoom config={SYSTEM_CONFIG} />;
}

/** The workspace registry's slot for the System tab. While the mirror's fragments stand, the System lives in its own crystal world (the
    one engine is mounted there); only the rested surface (?fragments=0) keeps this plain body. */
export function SystemRoomSlot() {
  const fragments = useFragments((s) => s.enabled);
  return fragments ? null : <SystemRoom />;
}
