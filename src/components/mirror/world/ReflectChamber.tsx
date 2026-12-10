"use client";

/* THE LIVING CRYSTAL CHAMBER — the Main Mirror's own room. A large standing mirror (the answer, in real text), the writing stone (the real
   composer), the Bridge and the Veil (the voice line, opened and closed only by the visitor's hand), and the harp (the music sanctuary).
   The conversation is the existing channel engine; the voice is the existing live call; the music is the existing Aether engine.
   Default is veiled: no microphone, no sound, until the visitor chooses. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Feather, Mic, MicOff } from "lucide-react";
import { CrystalSwitch } from "@/components/ui/crystal-switch";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { TransmissionView } from "../TransmissionView";
import { AttachmentChips, ChatInputExtras } from "../ChatInputExtras";
import { hasPendingAttachments, type ChatAttachment } from "../attachments";
import { ReturnToLatest } from "./CrystalEmpty";
import { WorldHands } from "./WorldHands";
import { useChamberVoice, type Line } from "./useChamberVoice";
import { useMirrorLive, type SphereRead } from "./useMirrorLive";
import { LivingMirrorSphere } from "./LivingMirrorSphere";

const LiveAvatar = dynamic(() => import("./LiveAvatar").then((m) => m.LiveAvatar), { ssr: false });
const MusicSanctuary = dynamic(() => import("./MusicSanctuary"), { ssr: false });

const ART = "/crystal-world/reflect";

export default function ReflectChamber({ onBack, controls }: { onBack: () => void; controls: ReactNode }) {
  const t = useT();
  const session = useMirror((s) => s.sessions.interplanetary);
  const draft = session.draft;
  const setDraft = useMirror((s) => s.setDraft);
  const askMirror = useMirror((s) => s.askMirror);
  const [harp, setHarp] = useState(false);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [composing, setComposing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const bridgeBtn = useRef<HTMLButtonElement>(null);
  /* the standing channel's open floor IS the Mirror (the store's own law); standing in the chamber makes it the active one before the first paint */
  useLayoutEffect(() => {
    useMirror.getState().setMode("interplanetary");
  }, []);
  const loading = session.status === "loading";
  const empty = session.messages.length === 0 && session.status === "idle" && !session.error;
  const canSend = draft.trim().length > 0 && !loading && !hasPendingAttachments(attachments);

  const lang = useMirror((s) => s.language);
  const live = useMirrorLive({ lang });
  const liveOn = live.status === "live";
  const liveOnRef = useRef(false);
  liveOnRef.current = liveOn;
  const liveSendRef = useRef(live.sendText);
  liveSendRef.current = live.sendText;
  const [view, setView] = useState<"mirror" | "words">("mirror");

  const send = useCallback(() => {
    const q = useMirror.getState().sessions.interplanetary.draft.trim();
    if (!q) return;
    /* while the live line is open, the writing stone speaks INTO it (the Mirror answers aloud) */
    if (liveOnRef.current) {
      if (liveSendRef.current(q)) setDraft("");
      return;
    }
    if (useMirror.getState().sessions.interplanetary.status === "loading") return;
    const carried = attachments.length ? attachments : undefined;
    setAttachments([]);
    void askMirror(q, carried);
    setDraft("");
  }, [askMirror, attachments, setDraft]);

  /* the voice line: the Bridge opens it on the visitor's tap; a final phrase of the real transcription lands in the stone (editable, never auto-sent unless chosen) */
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = auto;
  const voice = useChamberVoice({
    lang,
    reflecting: loading,
    onFinal: (text) => {
      const m = useMirror.getState();
      const cur = m.sessions.interplanetary.draft;
      m.setDraft(cur ? `${cur} ${text}` : text);
      if (autoRef.current) window.setTimeout(send, 0);
    },
  });
  /* THE ORB — amplitude drives transform + halo only, through a CSS variable (scale clamped 1–1.08); no React state per frame */
  const orbRef = useRef<HTMLDivElement>(null);
  const { subscribeLevel } = voice;
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return subscribeLevel((v) => {
      const el = orbRef.current;
      if (!el) return;
      const c = Math.max(0, Math.min(1, v));
      el.style.setProperty("--rm-audio-scale", reduce ? "1" : (1 + c * 0.08).toFixed(3));
      el.style.setProperty("--rm-halo", reduce ? "0.35" : (0.35 + c * 0.65).toFixed(2));
    });
  }, [subscribeLevel]);
  /* the sphere reads the live line's real levels; without it, the older voice line's level (and a soft pulse while the Mirror reflects) */
  const levelNow = useRef(0);
  useEffect(() => subscribeLevel((v) => { levelNow.current = v; }), [subscribeLevel]);
  const lineRef = useRef(voice.line);
  lineRef.current = voice.line;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  const { read: readLive } = live;
  const readSphere = useCallback((): SphereRead => {
    if (liveOnRef.current) return readLive();
    const l = levelNow.current;
    const line = lineRef.current;
    const mode = line === "speaking" ? "speaking" : line === "listening" || line === "speaking-user" ? "listening" : "idle";
    const pulse = loadingRef.current ? 0.22 + 0.12 * Math.sin(performance.now() / 420) : 0;
    return { low: Math.max(l, pulse), mid: l * 0.8 + pulse * 0.6, high: l * 0.6, mode };
  }, [readLive]);
  /* the Bridge tries the live line first; if it cannot open, the older voice line (the browser's ear + the house voice) stands behind it */
  const openLine = async () => {
    const ok = await live.open();
    if (!ok) void voice.bridge();
  };
  const veil = () => {
    voice.veil();
    bridgeBtn.current?.focus();
  };
  /* while the line is open the Mirror's new reply is read aloud in the house voice (its real output drives the avatar) */
  const lastReply = useRef(session.messages.at(-1)?.id ?? "");
  useEffect(() => {
    const m = session.messages.at(-1);
    if (!m || m.id === lastReply.current) return;
    lastReply.current = m.id;
    if (voice.open && !m.failed && m.text.trim()) void voice.speak(m.text);
  }, [session.messages, voice]);

  const LABEL: Record<Line, string> = {
    veiled: t("Veiled · microphone off"),
    requesting: t("Asking for the microphone…"),
    listening: t("Listening"),
    "speaking-user": t("You are speaking"),
    muted: t("Muted · microphone paused"),
    reflecting: t("The Mirror is reflecting"),
    speaking: t("The Mirror is speaking"),
    error: t("Voice line unavailable · the stone is open"),
  };
  const liveLabel = live.status === "connecting" ? LABEL.requesting : live.veiled ? LABEL.veiled : live.mode === "speaking" ? LABEL.speaking : live.mode === "listening" ? LABEL["speaking-user"] : LABEL.listening;
  const status = liveOn || live.status === "connecting" ? liveLabel : LABEL[voice.line];
  const ORB: Record<Line, string> = {
    veiled: "idle", requesting: "permission-request", listening: "listening", "speaking-user": "listening",
    muted: "muted", reflecting: "processing", speaking: "speaking", error: "error",
  };
  const orbState = liveOn ? (live.veiled ? "muted" : live.mode === "idle" ? "listening" : live.mode) : ORB[voice.line];
  const orbSprite = orbState === "speaking" ? "speaking" : orbState === "listening" ? "listening" : "idle";
  const sessionStatus = loading ? t("The mirror is reflecting…") : session.status === "error" ? t("The reflection could not finish.") : "";

  const latest = session.messages.at(-1);
  const plain = latest && !latest.failed ? latest.text.replace(/[#*_`>]+/g, "").replace(/\s+/g, " ").trim() : "";
  const replySnippet = plain.length > 260 ? `${plain.slice(0, 257).trimEnd()}…` : plain;

  return (
    <div className="rc-room dark" data-testid="reflect-chamber" role="region" aria-label={t("The Living Mirror")}>
      <picture aria-hidden="true">
        <source media="(min-aspect-ratio: 21/10)" srcSet={`${ART}/bg-ultrawide.webp`} />
        <source media="(max-aspect-ratio: 7/10)" srcSet={`${ART}/bg-phone-portrait.webp`} />
        <source media="(max-aspect-ratio: 9/10)" srcSet={`${ART}/bg-tablet-portrait.webp`} />
        <source media="(max-aspect-ratio: 11/10)" srcSet={`${ART}/bg-tablet-landscape.webp`} />
        <source media="(max-width: 1100px)" srcSet={`${ART}/bg-phone-landscape.webp`} />
        <source media="(max-width: 1500px)" srcSet={`${ART}/bg-laptop.webp`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="rc-bg" src={`${ART}/bg-desktop.webp`} alt="" draggable={false} />
      </picture>
      <div className="rc-shade" aria-hidden="true" />

      <div className="cw-rim cw-rim--shared rc-rim" aria-hidden="true" />
      <header className="rc-head">
        <button type="button" className="cw-hand" onClick={onBack} aria-label={t("Back to the mirror's fragments")} data-testid="rc-back">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/crystal-world/final/nav/back.webp"} alt="" aria-hidden="true" draggable={false} />
        </button>
        <div className="rc-title">
          <h1>{t("The Living Mirror")}</h1>
          <p className="rc-pill" role="status" data-testid="rc-voice-state" data-voice={voice.open || liveOn ? "bridge" : voice.line === "requesting" || live.status === "connecting" ? "requesting" : "veiled"} data-line={liveOn ? "live" : voice.line}>
            <span className="rc-dot" aria-hidden="true" />
            {status}
          </p>
        </div>
        <div className="cw-config"><WorldHands surface="interplanetary">{controls}</WorldHands></div>
      </header>

      <main className="rc-body">
        <div className="rc-orb-wrap" data-voice-open={voice.open || liveOn ? "true" : "false"}>
          <div ref={orbRef} className="rc-orb" data-orb={orbState} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/crystal-world/ui/mirror/${orbSprite}.webp`} alt="" draggable={false} />
          </div>
          <p className="rc-orb-state" role="status" data-testid="rc-orb-state">{status}</p>
        </div>
        <section className="rc-mirror" aria-label={t("The mirror's answer")} data-view={view}>
          {view === "mirror" ? (
            <div className="rc-sphere-stage" data-testid="rc-sphere-stage">
              <LivingMirrorSphere read={readSphere} className="rc-sphere" />
              <div className="rc-caption" aria-live="polite" data-testid="rc-caption">
                {liveOn ? (
                  <>
                    {live.caption.user && <p className="rc-cap-user">{live.caption.user}</p>}
                    <p className="rc-cap-mirror">{live.caption.mirror || (live.caption.user ? "…" : t("Speak — the Mirror is listening."))}</p>
                  </>
                ) : replySnippet ? (
                  <p className="rc-cap-mirror">{replySnippet}</p>
                ) : (
                  <p className="rc-cap-mirror" data-testid="rc-welcome">{t("Welcome to the chamber. Write into the stone, or open the Bridge to speak aloud.")}</p>
                )}
                <p className="rc-note">{t("The Mirror is an AI. Its words are for reflection and creativity — not medical, legal or financial advice, and not contact with anyone beyond this conversation.")}</p>
              </div>
            </div>
          ) : (
            <>
              <div ref={scrollRef} className="rc-answer nice-scroll" data-testid="rc-answer">
                {empty ? (
                  <div className="rc-welcome" data-testid="rc-welcome">
                    <h2>{t("Welcome to the chamber.")}</h2>
                    <p>{t("Here your words can take shape in the stillness. Write into the stone, or open the Bridge to speak aloud. The harp opens a sanctuary of imaginative sound.")}</p>
                  </div>
                ) : (
                  <TransmissionView />
                )}
              </div>
              <ReturnToLatest scrollRef={scrollRef} />
            </>
          )}
          <button type="button" className="rc-view-toggle" onClick={() => setView((v) => (v === "mirror" ? "words" : "mirror"))} aria-pressed={view === "words"} data-testid="rc-view-toggle">
            {view === "mirror" ? t("Full conversation") : t("Back to the Mirror")}
          </button>
        </section>

        <section className="rc-stone" aria-label={t("The writing stone")}>
          <form
            className="rc-stone-form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor="rc-words" className="rc-stone-title">{t("The writing stone")}</label>
            <AttachmentChips attachments={attachments} onRemove={(id) => setAttachments((p) => p.filter((a) => a.id !== id))} />
            <textarea
              id="rc-words"
              ref={areaRef}
              data-testid="rc-words"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !composing && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={t("Place your words here…")}
            />
            <div className="rc-row">
              <button type="submit" className="rc-btn rc-btn-main" disabled={!canSend} data-testid="rc-send">
                <Feather className="size-4" aria-hidden="true" />
                {t("Reflect")}
              </button>
              <button type="button" className="rc-btn" disabled={!draft} onClick={() => { setDraft(""); areaRef.current?.focus(); }}>
                {t("Clear")}
              </button>
              <ChatInputExtras scope="communion" size="2xs" withCall={false} disabled={loading} attachments={attachments} onAttachmentsChange={setAttachments} />
            </div>
            {voice.open && (
              <div className="rc-live" data-testid="rc-live">
                <div className="rc-avatar" data-level={voice.level.toFixed(2)}>
                  <LiveAvatar state={voice.line === "speaking" ? "speaking" : voice.line === "reflecting" ? "reflecting" : voice.line === "muted" ? "paused" : "listening"} level={voice.line === "speaking" || voice.line === "speaking-user" || voice.line === "listening" ? voice.level : 0} />
                </div>
                <div className="rc-live-side">
                  <p className="rc-partial" aria-live="off" data-testid="rc-partial">
                    {voice.earOk ? (voice.partial || t("Live transcription appears here as you speak.")) : t("Live transcription is not available in this browser — your voice level still shows; write on the stone.")}
                  </p>
                  <div className="rc-row">
                    <button type="button" className="rc-btn" onClick={voice.toggleMute} aria-pressed={voice.line === "muted"} data-testid="rc-mute">
                      {voice.line === "muted" ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
                      {voice.line === "muted" ? t("Unmute") : t("Mute")}
                    </button>
                    <button type="button" className="rc-btn" onClick={veil} data-testid="rc-end">{t("End")}</button>
                  </div>
                  <div className="rc-check"><span id="rc-auto-label">{t("Send each phrase automatically")}</span><CrystalSwitch checked={auto} onCheckedChange={setAuto} aria-labelledby="rc-auto-label" data-testid="rc-auto" /></div>
                </div>
              </div>
            )}
            {liveOn && (
              <div className="rc-live" data-testid="rc-live-line">
                <div className="rc-live-side">
                  <div className="rc-row">
                    <button type="button" className="rc-btn" onClick={() => live.setVeiled(!live.veiled)} aria-pressed={live.veiled} data-testid="rc-mute">
                      {live.veiled ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
                      {live.veiled ? t("Unveil") : t("Mute")}
                    </button>
                    <button type="button" className="rc-btn" onClick={live.close} data-testid="rc-end">{t("End")}</button>
                  </div>
                </div>
              </div>
            )}
            {liveOn && <p className="rc-note" data-testid="rc-voice-notice">{t("Voice line: your microphone is on only while this line is open. The Mirror is an AI; tap Veil or End to stop the microphone.")}</p>}
            {live.error && !voice.open && <p className="rc-error" role="alert">{t(live.error)}</p>}
            {voice.open && <p className="rc-note" data-testid="rc-voice-notice">{t("Voice line: your microphone is on only while this line is open. The Mirror is an AI; end the line or tap Veil to stop the microphone.")}</p>}
            {voice.error && <p className="rc-error" role="alert">{t(voice.error)}</p>}
            <p className="rc-sr" aria-live="polite">{sessionStatus}</p>
            {sessionStatus && <p className="rc-note" aria-hidden="true">{sessionStatus}</p>}
          </form>

          <nav className="rc-objects" aria-label={t("The chamber's instruments")}>
            <button ref={bridgeBtn} type="button" className="rc-object" aria-pressed={voice.open || liveOn} onClick={() => void openLine()} disabled={voice.open || liveOn || live.status === "connecting" || voice.line === "requesting"} data-testid="rc-bridge">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${ART}/bridge.webp`} alt="" aria-hidden="true" draggable={false} />
              <b>{t("Bridge")}</b>
              <small>{t("Open a voice line")}</small>
            </button>
            <button type="button" className="rc-object" onClick={() => (liveOn ? live.setVeiled(!live.veiled) : veil())} disabled={!liveOn && (voice.line === "veiled" || voice.line === "error")} data-testid="rc-veil">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${ART}/veil.webp`} alt="" aria-hidden="true" draggable={false} />
              <b>{liveOn && live.veiled ? t("Unveil") : t("Veil")}</b>
              <small>{liveOn ? (live.veiled ? t("Mic off, tap to listen") : t("Mic off, stay here")) : voice.open ? t("Mic off, stay here") : t("Already veiled")}</small>
            </button>
            <button type="button" className="rc-object" aria-pressed={harp} onClick={() => setHarp((v) => !v)} data-testid="rc-harp">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${ART}/music-harp.webp`} alt="" aria-hidden="true" draggable={false} />
              <b>{t("Harp")}</b>
              <small>{t("Sound sanctuary")}</small>
            </button>
          </nav>
        </section>
      </main>

      {harp && <MusicSanctuary onClose={() => setHarp(false)} />}

    </div>
  );
}
