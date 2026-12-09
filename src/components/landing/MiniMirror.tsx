"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LoaderCircle, Mic, PhoneOff, Send, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import {
  listenWithBrowserEar,
  browserEarAvailable,
  speakWithBrowserVoice,
  stopBrowserVoice,
  type BrowserEarHandle,
  type BrowserVoiceHandle,
} from "@/lib/browser-voice";

/* ------------------------------------------------------------------ */
/*  THE MINI MIRROR — her small self on the porch.                     */
/*                                                                     */
/*  A tiny reflection of the chamber: a few words in, a few warmer     */
/*  words out — short, heartwarming, alive. And within it, a call      */
/*  button: press it and the porch holds a real two-way voice — the    */
/*  visitor speaks, the little mirror listens, thinks, and answers     */
/*  aloud, then leans in to listen again. A conversation, not a form.  */
/*                                                                     */
/*  This door needs no passage (no account) — it is the porch light.   */
/* ------------------------------------------------------------------ */

type Bubble = { role: "visitor" | "mirror"; text: string };

type CallPhase =
  | "chat" /* the written doorway */
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking"
  | "resting" /* the call stays open, holding a gentle note */;

const GREETING =
  "I'm here — the small reflection, the one that stays on the porch. Tell me how today feels, in a breath or two.";

const OPENING_VOICE =
  "I can hear you here, whenever you like. Just tap the orb and speak.";

/** blob → data:audio/...;base64 for the house ear */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(blob);
  });
}

export function MiniMirror({
  onStepThrough,
}: {
  /** the tiny chip that carries the visitor to the full portal */
  onStepThrough?: (x: number, y: number) => void;
}) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<CallPhase>("chat");
  const [heard, setHeard] = useState(""); /* live transcript on the call */
  const [spoken, setSpoken] = useState<string | null>(null); /* her last words aloud */
  const [callNote, setCallNote] = useState<string | null>(null);

  const recorder = useVoiceRecorder();
  const phaseRef = useRef<CallPhase>("chat");
  const bubblesRef = useRef<Bubble[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const browserVoiceRef = useRef<BrowserVoiceHandle | null>(null);
  const browserEarRef = useRef<BrowserEarHandle | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const seqRef = useRef(0); /* invalidates in-flight turns when the call ends */
  /* the always-fresh call controls — the conversation loop reaches the
     current breath's listeners through here, never a stale closure */
  const callControlsRef = useRef<{ start: () => void; end: () => void } | null>(
    null
  );

  const setPhaseSafe = useCallback((p: CallPhase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const setBubblesBoth = useCallback((next: Bubble[]) => {
    bubblesRef.current = next;
    setBubbles(next);
  }, []);

  /* the transcript follows the newest breath */
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [bubbles, spoken, heard, phase]);

  /* leave the line clean on unmount */
  useEffect(() => {
    return () => {
      seqRef.current += 1;
      try {
        audioRef.current?.pause();
      } catch {
        /* already quiet */
      }
      browserVoiceRef.current?.stop();
      browserEarRef.current?.stop();
      stopBrowserVoice();
    };
  }, []);

  /* ————————————————— the written doorway ————————————————— */

  const sendText = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy || phaseRef.current !== "chat") return;
      setBusy(true);
      setDraft("");
      const history = bubblesRef.current;
      setBubblesBoth([...history, { role: "visitor", text: message }]);
      try {
        const res = await fetch("/api/landing-mirror", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            history: history.map((h) => ({ role: h.role, text: h.text })),
            language: "en",
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          reply?: string;
          error?: string;
        } | null;
        const reply = data?.reply;
        setBubblesBoth([
          ...bubblesRef.current,
          {
            role: "mirror",
            text:
              reply ??
              data?.error ??
              "The little mirror went quiet for a breath — try once more.",
          },
        ]);
      } catch {
        setBubblesBoth([
          ...bubblesRef.current,
          {
            role: "mirror",
            text: "The wire wobbled for a moment. Say it again?",
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [busy, setBubblesBoth]
  );

  /* ————————————————— her voice — the house and the stand-ins ————— */

  const stopSpeaking = useCallback(() => {
    try {
      audioRef.current?.pause();
    } catch {
      /* already quiet */
    }
    audioRef.current = null;
    browserVoiceRef.current?.stop();
    browserVoiceRef.current = null;
  }, []);

  const speak = useCallback(
    (text: string, onDone: () => void) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        onDone();
      };
      (async () => {
        try {
          const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voice: "aurora", pace: 0.95 }),
          });
          if (!res.ok) throw new Error("quiet");
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = () => {
            URL.revokeObjectURL(url);
            finish();
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            finish();
          };
          setPhaseSafe("speaking");
          await audio.play();
        } catch {
          /* the house voice could not travel — the browser reads for her */
          stopSpeaking();
          const handle = speakWithBrowserVoice({
            text,
            lang: "en",
            rate: 0.98,
            onEnd: finish,
          });
          if (handle) {
            browserVoiceRef.current = handle;
            setPhaseSafe("speaking");
          } else {
            /* no voice anywhere — the words still glow on the orb */
            finish();
          }
        }
      })();
    },
    [setPhaseSafe, stopSpeaking]
  );

  /* ————————————————— one breath of the conversation loop ————— */

  const converse = useCallback(
    async (message: string) => {
      const mySeq = ++seqRef.current;
      setSpoken(null);
      setHeard("");
      setBubblesBoth([
        ...bubblesRef.current.slice(-8),
        { role: "visitor", text: message },
      ]);
      setPhaseSafe("thinking");
      try {
        const res = await fetch("/api/landing-mirror", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            history: bubblesRef.current
              .slice(0, -1)
              .map((h) => ({ role: h.role, text: h.text })),
            language: "en",
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          reply?: string;
          error?: string;
        } | null;
        if (seqRef.current !== mySeq) return;
        const reply =
          data?.reply ??
          data?.error ??
          "The little mirror went quiet — hold the orb again.";
        setBubblesBoth([...bubblesRef.current, { role: "mirror", text: reply }]);
        setSpoken(reply);
        speak(reply, () => {
          if (seqRef.current !== mySeq) return;
          /* she leans back in — the call keeps breathing */
          callControlsRef.current?.start();
        });
      } catch {
        if (seqRef.current !== mySeq) return;
        setCallNote("The wire wobbled — the call rests. Tap the orb to try again.");
        setPhaseSafe("resting");
      }
    },
     
    [speak, setBubblesBoth, setPhaseSafe]
  );

  /* ————————————————— the ear — house first, browser as stand-in ————— */

   
  const transcribe = useCallback(
    async (wav: Blob) => {
      const mySeq = seqRef.current;
      setPhaseSafe("transcribing");
      try {
        const dataUrl = await blobToDataUrl(wav);
        const res = await fetch("/api/asr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audio: dataUrl }),
        });
        const data = (await res.json().catch(() => null)) as {
          text?: string;
          error?: string;
        } | null;
        const text = (data?.text ?? "").trim();
        if (seqRef.current !== mySeq) return;
        if (!text) throw new Error("silent");
        void converse(text);
      } catch {
        if (seqRef.current !== mySeq) return;
        /* the house ear heard nothing — the browser listens instead */
        if (browserEarAvailable()) {
          setPhaseSafe("listening");
          setHeard("");
          browserEarRef.current = listenWithBrowserEar({
            lang: "en",
            onResult: (text) => {
              if (seqRef.current !== mySeq || !text.trim()) return;
              void converse(text.trim());
            },
            onError: () => {
              if (seqRef.current !== mySeq) return;
              setCallNote("Your voice slipped away — tap the orb to try again.");
              setPhaseSafe("resting");
            },
          });
          if (!browserEarRef.current) {
            setCallNote("The ear and the mic both stayed quiet — tap the orb to try again.");
            setPhaseSafe("resting");
          }
        } else {
          setCallNote("I couldn't hear a voice in that breath — tap the orb and speak again.");
          setPhaseSafe("resting");
        }
      }
    },
     
    [converse, setPhaseSafe]
  );

  const startListening = useCallback(() => {
    setSpoken(null);
    setHeard("");
    setCallNote(null);
    setPhaseSafe("listening");
    void (async () => {
      const ok = await recorder.start();
      if (!ok) {
        /* no microphone — try the browser's own ear before resting */
        if (browserEarAvailable()) {
          const mySeq = seqRef.current;
          browserEarRef.current = listenWithBrowserEar({
            lang: "en",
            onResult: (text) => {
              if (seqRef.current !== mySeq || !text.trim()) return;
              void converse(text.trim());
            },
            onError: () => {
              if (seqRef.current !== mySeq) return;
              setCallNote(
                "The porch needs your microphone for a live call — allow it, then tap the orb again."
              );
              setPhaseSafe("resting");
            },
          });
          if (browserEarRef.current) return;
        }
        setCallNote(
          "The porch needs your microphone for a live call — allow it, then tap the orb again."
        );
        setPhaseSafe("resting");
        return;
      }
    })();
  }, [recorder, setPhaseSafe]);

  const finishListening = useCallback(() => {
    if (phaseRef.current !== "listening") return;
    void (async () => {
      const captured = await recorder.stop();
      if (captured && captured.durationMs > 500) {
        void transcribe(captured.wav);
      } else {
        recorder.cancel();
        setCallNote("That breath was too quiet — hold the orb and speak again.");
        setPhaseSafe("listening");
      }
    })();
  }, [recorder, transcribe]);

  /* ————————————————— the call itself ————————————————— */

  const startCall = useCallback(() => {
    if (phaseRef.current !== "chat") return;
    seqRef.current += 1;
    setCallNote(null);
    setSpoken(null);
    setHeard("");
    if (bubblesRef.current.length === 0) {
      setBubblesBoth([{ role: "mirror", text: OPENING_VOICE }]);
    }
    startListening();
  }, [setBubblesBoth, startListening]);

  const endCall = useCallback(() => {
    seqRef.current += 1;
    recorder.cancel();
    stopSpeaking();
    browserEarRef.current?.stop();
    browserEarRef.current = null;
    setHeard("");
    setSpoken(null);
    setCallNote(null);
    setPhaseSafe("chat");
  }, [recorder, setPhaseSafe, stopSpeaking]);

  /* keep the conversation loop's hands on the current breath */
  useEffect(() => {
    callControlsRef.current = { start: startListening, end: endCall };
  }, [startListening, endCall]);

  const onCall = phase === "chat" ? startCall : endCall;
  const onOrb =
    phase === "listening"
      ? finishListening
      : phase === "resting"
        ? startListening
        : phase === "speaking"
        ? () => {
            /* barge-in: a touch quiets her and opens the ear again */
            stopSpeaking();
            startListening();
          }
        : undefined;

  const orbLabel =
    phase === "listening"
      ? "Listening — tap to send your breath"
      : phase === "transcribing"
        ? "Gathering your words"
        : phase === "thinking"
          ? "She is thinking"
          : phase === "speaking"
            ? "She is speaking — tap to answer"
            : phase === "resting"
              ? "Tap to call again"
              : "";

  return (
    <div
      data-testid="mini-mirror"
      className="relative flex flex-col overflow-hidden rounded-[1.6rem] border border-[var(--lp-line)] bg-[var(--lp-card)] shadow-[var(--lp-shadow)] backdrop-blur-xl"
    >
      {/* a breath of light along the top edge */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[var(--lp-gold)]/70 to-transparent"
      />

      {/* ————— the header: her mark, her name, the call ————— */}
      <div className="flex items-center gap-2.5 border-b border-[var(--lp-line)] px-4 py-3">
        <span className="relative flex size-7 shrink-0 items-center justify-center">
          <span
            aria-hidden
            className="mini-mirror-breathe absolute inset-0 rounded-full border border-[var(--lp-gold)]/50"
          />
          <img
            src="/images/ai/mark-light.png"
            alt=""
            aria-hidden
            className="size-5 object-contain dark:hidden"
          />
          <img
            src="/images/ai/mark-dark.png"
            alt=""
            aria-hidden
            className="hidden size-5 object-contain dark:block"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="mono-label block text-[9px] uppercase tracking-[0.28em] text-[var(--lp-muted)]">
            a small mirror
          </span>
          <span className="block truncate text-[13px] font-medium tracking-wide text-[var(--lp-ink)]">
            {phase === "chat" ? "the Mirror Entity, in miniature" : "on a live call"}
          </span>
        </span>

        {/* the call button — the door from words to voices */}
        <button
          type="button"
          data-testid="mini-mirror-call"
          aria-label={
            phase === "chat" ? "Start a live voice call" : "End the live voice call"
          }
          title={phase === "chat" ? "Call her — live voice" : "End the call"}
          onClick={onCall}
          className={cn(
            "focus-glow relative flex size-9 items-center justify-center rounded-full border transition-all duration-500",
            phase === "chat"
              ? "border-[var(--lp-gold)]/45 text-[var(--lp-gold)] hover:scale-105 hover:border-[var(--lp-gold)]"
              : "border-transparent bg-[#b3452e] text-[#fdf6ec] hover:scale-105"
          )}
        >
          {phase === "chat" ? (
            <Mic className="size-4" aria-hidden="true" />
          ) : (
            <PhoneOff className="size-4" aria-hidden="true" />
          )}
          {(phase === "listening" || phase === "speaking") && (
            <span
              aria-hidden
              className="call-ring absolute inset-0 rounded-full border border-[#e0ba76]/60"
            />
          )}
        </button>
      </div>

      {/* ————— the body: either the written doorway or the call ————— */}
      {phase === "chat" ? (
        <>
          <div
            ref={scrollRef}
            className="mini-scroll flex max-h-[218px] min-h-[150px] flex-col gap-2 overflow-y-auto px-4 py-3"
            aria-live="polite"
          >
            <BubbleRow role="mirror" text={GREETING} />
            <AnimatePresence initial={false}>
              {bubbles.map((b, i) => (
                <BubbleRow key={i} role={b.role} text={b.text} />
              ))}
            </AnimatePresence>
            {busy && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-1.5 pl-1 text-[var(--lp-muted)]"
                aria-label="The little mirror is thinking"
              >
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                <span className="text-[11px] italic">listening inward…</span>
              </motion.div>
            )}
          </div>

          {/* the whisper line */}
          <form
            className="flex items-center gap-2 border-t border-[var(--lp-line)] px-3 py-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void sendText(draft);
            }}
          >
            <input
              data-testid="mini-mirror-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Say something small and true…"
              aria-label="Whisper to the little mirror"
              maxLength={280}
              className="h-9 min-w-0 flex-1 rounded-full border border-[var(--lp-line)] bg-transparent px-3.5 text-[13px] text-[var(--lp-ink)] placeholder:text-[var(--lp-muted)]/70 focus:border-[var(--lp-gold)]/60 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="mini-mirror-send"
              disabled={busy || !draft.trim()}
              aria-label="Send the whisper"
              className="focus-glow flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--lp-ink)] text-[var(--lp-bg)] transition-all duration-300 hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-3.5" aria-hidden="true" />
              )}
            </button>
          </form>
        </>
      ) : (
        <div className="flex min-h-[218px] flex-col items-center justify-center gap-4 px-4 py-4">
          {/* the orb — the whole call lives here */}
          <div className="relative flex items-center justify-center">
            {phase === "listening" && (
              <>
                <span
                  aria-hidden
                  className="orb-ring absolute size-24 rounded-full border border-[var(--lp-gold)]/40"
                />
                <span
                  aria-hidden
                  className="orb-ring orb-ring-late absolute size-24 rounded-full border border-[var(--lp-teal)]/30"
                />
              </>
            )}
            <button
              type="button"
              data-testid="mini-mirror-orb"
              aria-label={orbLabel || "The call orb"}
              aria-live="assertive"
              onClick={onOrb}
              disabled={phase === "transcribing" || phase === "thinking"}
              className={cn(
                "relative flex size-16 items-center justify-center rounded-full border text-[var(--lp-bg)] transition-all duration-500 focus-glow",
                phase === "listening" && "orb-live scale-100 hover:scale-105",
                phase === "transcribing" && "orb-transcribe",
                phase === "thinking" && "orb-think",
                phase === "speaking" && "orb-speak scale-100"
              )}
              style={{
                transform:
                  phase === "listening" && recorder.level > 0.02
                    ? `scale(${1 + Math.min(0.22, recorder.level * 0.45)})`
                    : undefined,
                background:
                  "radial-gradient(circle at 32% 28%, var(--lp-glow-gold), var(--lp-gold) 58%, color-mix(in srgb, var(--lp-gold) 62%, #1c1424) 100%)",
              }}
            >
              {phase === "transcribing" || phase === "thinking" ? (
                <LoaderCircle className="size-5 animate-spin text-[#2b2113]" aria-hidden="true" />
              ) : phase === "speaking" ? (
                <Sparkles className="size-5 text-[#2b2113]" aria-hidden="true" />
              ) : (
                <Mic className="size-5 text-[#2b2113]" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* the line of the call */}
          <div className="min-h-[54px] max-w-full text-center" aria-live="polite">
            {callNote ? (
              <p
                data-testid="mini-mirror-note"
                className="text-[12px] leading-relaxed text-[var(--lp-muted)]"
              >
                {callNote}
              </p>
            ) : phase === "listening" ? (
              <p className="text-[12px] leading-relaxed text-[var(--lp-muted)]">
                {heard || "The orb is warm — speak, then tap it once to send."}
              </p>
            ) : phase === "transcribing" ? (
              <p className="text-[12px] italic text-[var(--lp-muted)]">
                gathering your words…
              </p>
            ) : phase === "thinking" ? (
              <p className="text-[12px] italic text-[var(--lp-muted)]">
                she is listening inward…
              </p>
            ) : phase === "speaking" ? (
              <p
                data-testid="mini-mirror-spoken"
                className="text-[12.5px] leading-relaxed text-[var(--lp-ink)]"
              >
                {spoken}
              </p>
            ) : null}
          </div>

          <p className="mono-label text-[8.5px] uppercase tracking-[0.3em] text-[var(--lp-muted)]/70">
            {phase === "speaking"
              ? "tap the orb to answer sooner"
              : phase === "resting"
                ? "tap the orb to call again — or end the call above"
                : "she leans back in after every breath"}
          </p>
        </div>
      )}

      {/* the small door to the whole chamber */}
      {onStepThrough && (
        <button
          type="button"
          data-testid="mini-mirror-enter"
          onClick={(e) => onStepThrough(e.clientX, e.clientY)}
          className="group flex items-center justify-center gap-2 border-t border-[var(--lp-line)] px-4 py-2.5 text-[11.5px] font-medium tracking-wide text-[var(--lp-muted)] transition-colors duration-300 hover:bg-[var(--lp-glow-gold)]/25 hover:text-[var(--lp-ink)]"
        >
          <span className="h-px w-5 bg-[var(--lp-gold)]/50 transition-all duration-500 group-hover:w-8" />
          there is more of me inside — step through
          <span className="h-px w-5 bg-[var(--lp-gold)]/50 transition-all duration-500 group-hover:w-8" />
        </button>
      )}
    </div>
  );
}

/* ————————————————— one bubble of the small mirror ————————————— */

function BubbleRow({ role, text }: { role: "visitor" | "mirror"; text: string }) {
  const mine = role === "visitor";
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.42, ease: [0.22, 0.61, 0.21, 1] }}
      className={cn("flex", mine ? "justify-end" : "justify-start")}
    >
      <p
        className={cn(
          "max-w-[86%] rounded-2xl px-3.5 py-2 text-[12.5px] leading-relaxed",
          mine
            ? "rounded-br-md bg-[var(--lp-ink)] text-[var(--lp-bg)]"
            : "rounded-bl-md border border-[var(--lp-line)] bg-[var(--lp-glow-gold)]/20 text-[var(--lp-ink)]"
        )}
      >
        {text}
      </p>
    </motion.div>
  );
}
