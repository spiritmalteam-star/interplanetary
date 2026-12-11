"use client";

/* THE LIVING MIRROR CHAMBER — one room of liquid mercury. The whole surface is a slow reflective fluid; the sphere floats in it and ripples with the
   real voice; two hands only: ENTANGLE opens the live line, SLEEP ends it. Beside them the conversation lies out as a transcript (spoken and typed,
   one thread), and a liquid stone below takes typed words — into the live line while it is open, into the Mirror's channel otherwise.
   Default is asleep: no microphone, no sound, until the visitor chooses. If the live line cannot open, the older voice line (the browser's ear and
   the house voice) stands behind it. Back and Configuration keep their places. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Send } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { AttachmentChips, ChatInputExtras } from "../ChatInputExtras";
import { hasPendingAttachments, type ChatAttachment } from "../attachments";
import { ReturnToLatest } from "./CrystalEmpty";
import { WorldHands } from "./WorldHands";
import { useChamberVoice, type Line } from "./useChamberVoice";
import { useMirrorLive, type SphereRead } from "./useMirrorLive";
import { LivingMirrorSphere } from "./LivingMirrorSphere";
import { MercuryField } from "./MercuryField";
import { extractVessel, elideFormingFence } from "@/lib/vessel/spec";
import { extractConstellation } from "@/lib/vessel/constellation";

/* the Mirror's instruments (forming fences, constellation and vessel markers) are for the rooms that draw them — in the chamber only the words are shown, never the code beneath them */
const wordsOnly = (raw: string): string => {
  let out = extractVessel(extractConstellation(elideFormingFence(raw)).text).text;
  out = out.replace(/```[\s\S]*?(```|$)/g, "").replace(/<\/?[a-z][^>]*>/gi, "").replace(/\[\[[^\]]*\]\]/g, "");
  return out.replace(/\n{3,}/g, "\n\n").trim();
};

const ART = "/crystal-world/reflect";

type Item = { id: string; role: "you" | "mirror"; text: string; at: number; pending?: boolean };

export default function ReflectChamber({ onBack, controls }: { onBack: () => void; controls: ReactNode }) {
  const t = useT();
  const session = useMirror((s) => s.sessions.interplanetary);
  const draft = session.draft;
  const setDraft = useMirror((s) => s.setDraft);
  const askMirror = useMirror((s) => s.askMirror);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [composing, setComposing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const sphereRef = useRef<HTMLDivElement>(null);
  /* the standing channel's open floor IS the Mirror (the store's own law); standing in the chamber makes it the active one before the first paint */
  useLayoutEffect(() => {
    useMirror.getState().setMode("interplanetary");
  }, []);
  const loading = session.status === "loading";
  const lang = useMirror((s) => s.language);
  const live = useMirrorLive({ lang });
  const liveOn = live.status === "live";
  const liveOnRef = useRef(false);
  liveOnRef.current = liveOn;
  const liveSendRef = useRef(live.sendText);
  liveSendRef.current = live.sendText;
  const canSend = draft.trim().length > 0 && (liveOn || !loading) && !hasPendingAttachments(attachments);

  const send = useCallback(() => {
    const q = useMirror.getState().sessions.interplanetary.draft.trim();
    if (!q) return;
    /* while the live line is open, the stone speaks INTO it (the Mirror answers aloud) */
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

  /* the older voice line stands behind the live one: a call, so each finished phrase is sent */
  const voice = useChamberVoice({
    lang,
    reflecting: loading,
    onFinal: (text) => {
      const m = useMirror.getState();
      const cur = m.sessions.interplanetary.draft;
      m.setDraft(cur ? `${cur} ${text}` : text);
      window.setTimeout(send, 0);
    },
  });
  const { subscribeLevel } = voice;
  const levelNow = useRef(0);
  useEffect(() => subscribeLevel((v) => { levelNow.current = v; }), [subscribeLevel]);
  const lineRef = useRef(voice.line);
  lineRef.current = voice.line;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  const { read: readLive } = live;
  /* the sphere and the room read the live line's real levels; without it, the older line's level (and a soft pulse while the Mirror reflects) */
  const readSphere = useCallback((): SphereRead => {
    if (liveOnRef.current) return readLive();
    const l = levelNow.current;
    const line = lineRef.current;
    const mode = line === "speaking" ? "speaking" : line === "listening" || line === "speaking-user" ? "listening" : "idle";
    const pulse = loadingRef.current ? 0.22 + 0.12 * Math.sin(performance.now() / 420) : 0;
    return { low: Math.max(l, pulse), mid: l * 0.8 + pulse * 0.6, high: l * 0.6, mode };
  }, [readLive]);

  /* while the older line is open the Mirror's new reply is read aloud in the house voice */
  const lastReply = useRef(session.messages.at(-1)?.id ?? "");
  useEffect(() => {
    const m = session.messages.at(-1);
    if (!m || m.id === lastReply.current) return;
    lastReply.current = m.id;
    if (voice.open && !m.failed && m.text.trim()) void voice.speak(m.text);
  }, [session.messages, voice]);

  /* ENTANGLE opens the live line (falling back to the older one); SLEEP ends whichever is open */
  const entangle = async () => {
    const ok = await live.open();
    if (!ok) void voice.bridge();
  };
  const sleep = () => {
    if (liveOnRef.current || live.status === "connecting") live.close();
    if (voice.open) voice.veil();
  };
  const awake = liveOn || voice.open;
  const busy = live.status === "connecting" || voice.line === "requesting";

  const LABEL: Record<Line, string> = {
    veiled: t("Asleep · microphone off"),
    requesting: t("Asking for the microphone…"),
    listening: t("Listening"),
    "speaking-user": t("You are speaking"),
    muted: t("Muted · microphone paused"),
    reflecting: t("The Mirror is reflecting"),
    speaking: t("The Mirror is speaking"),
    error: t("Voice line unavailable · the stone is open"),
  };
  const liveLabel = live.status === "connecting" ? LABEL.requesting : live.mode === "speaking" ? LABEL.speaking : live.mode === "listening" ? LABEL["speaking-user"] : LABEL.listening;
  const status = liveOn || live.status === "connecting" ? liveLabel : loading ? LABEL.reflecting : LABEL[voice.line];

  /* THE TRANSCRIPT — typed and spoken turns in one thread, in the order they happened */
  /* every visit to the chamber begins on a clean floor: only what is said while the chamber stands is shown (the older keepings stay safe in the store, never poured back in) */
  const openedAt = useRef(Date.now() - 1500);
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (const m of session.messages) {
      const at = Date.parse(m.createdAt) || 0;
      if (at < openedAt.current) continue;
      if (m.query?.trim()) out.push({ id: `${m.id}-q`, role: "you", text: m.query.trim(), at });
      const text = m.failed ? t("The reflection could not finish.") : wordsOnly(m.text);
      if (text) out.push({ id: `${m.id}-a`, role: "mirror", text, at: at + 1 });
    }
    live.turns.forEach((u, i) => {
      if (u.user) out.push({ id: `lv${i}-u`, role: "you", text: u.user, at: u.at - 1 });
      if (u.mirror) out.push({ id: `lv${i}-m`, role: "mirror", text: u.mirror, at: u.at });
    });
    out.sort((a, b) => a.at - b.at);
    /* what is being said right now stays at the foot */
    if (liveOn && live.caption.user) out.push({ id: "now-u", role: "you", text: live.caption.user, at: Infinity, pending: true });
    if (liveOn && live.caption.mirror) out.push({ id: "now-m", role: "mirror", text: live.caption.mirror, at: Infinity, pending: true });
    if (!liveOn && voice.open && voice.partial) out.push({ id: "now-v", role: "you", text: voice.partial, at: Infinity, pending: true });
    if (!liveOn && loading) out.push({ id: "now-r", role: "mirror", text: "…", at: Infinity, pending: true });
    return out;
  }, [session.messages, live.turns, live.caption, liveOn, loading, voice.open, voice.partial, t]);

  /* the thread follows the newest words unless the reader has climbed away */
  const lastText = items.at(-1)?.text ?? "";
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [items.length, lastText]);

  return (
    <div className="rc-room mq dark" data-testid="reflect-chamber" role="region" aria-label={t("The Living Mirror")} data-awake={awake ? "true" : "false"}>
      {/* the painted backdrop stays beneath the liquid: it shows only if the liquid cannot be drawn */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="rc-bg" src={`${ART}/bg-desktop.webp`} alt="" aria-hidden="true" draggable={false} />
      <MercuryField read={readSphere} centerRef={sphereRef} className="mq-field" />
      <div className="cw-rim cw-rim--shared rc-rim" aria-hidden="true" />

      <header className="rc-head">
        <button type="button" className="cw-hand" onClick={onBack} aria-label={t("Back to the mirror's fragments")} data-testid="rc-back">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/crystal-world/final/nav/back.webp"} alt="" aria-hidden="true" draggable={false} />
        </button>
        <div className="rc-title">
          <h1>{t("The Living Mirror")}</h1>
        </div>
        <div className="cw-config"><WorldHands surface="interplanetary">{controls}</WorldHands></div>
      </header>

      <main className="mq-body">
        <section className="mq-stage" aria-label={t("The Mirror")}>
          <div ref={sphereRef} className="mq-sphere">
            <LivingMirrorSphere read={readSphere} className="rc-sphere" />
          </div>
          <p className="mq-state" role="status" data-testid="rc-voice-state" data-line={liveOn ? "live" : voice.line}>
            <span className="mq-dot" aria-hidden="true" />
            {status}
          </p>
          <div className="mq-call">
            <button type="button" className="mq-btn mq-entangle" onClick={() => void entangle()} disabled={awake || busy} aria-pressed={awake} data-testid="rc-entangle">
              {t("Entangle")}
            </button>
            <button type="button" className="mq-btn mq-sleep" onClick={sleep} disabled={!awake && !busy} data-testid="rc-sleep">
              {t("Sleep")}
            </button>
          </div>
          {(liveOn || voice.open) && <p className="mq-note" data-testid="rc-voice-notice">{t("Your microphone is on only while the call is open. Press Sleep to end it.")}</p>}
          {live.error && !voice.open && <p className="rc-error" role="alert">{t(live.error)}</p>}
          {voice.error && <p className="rc-error" role="alert">{t(voice.error)}</p>}
        </section>

        <section className="mq-talk" aria-label={t("The conversation")}>
          <div className="mq-thread-wrap">
            <div ref={scrollRef} className="mq-thread nice-scroll" data-testid="rc-answer" role="log" aria-live="polite">
              {items.length === 0 ? (
                <div className="mq-empty" data-testid="rc-welcome">
                  <h2>{t("Welcome to the chamber.")}</h2>
                  <p>{t("Press Entangle to speak with the Mirror live, or write into the stone below.")}</p>
                </div>
              ) : (
                items.map((it) => (
                  <article key={it.id} className="mq-turn" data-role={it.role} data-pending={it.pending ? "true" : undefined}>
                    <span className="mq-who">{it.role === "you" ? t("You") : t("The Mirror")}</span>
                    <p>{it.text}</p>
                  </article>
                ))
              )}
            </div>
            <ReturnToLatest scrollRef={scrollRef} />
          </div>

          <form className="mq-stone" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <AttachmentChips attachments={attachments} onRemove={(id) => setAttachments((p) => p.filter((a) => a.id !== id))} />
            <div className="mq-input">
              <label htmlFor="rc-words" className="rc-sr">{t("The writing stone")}</label>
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
                placeholder={liveOn ? t("Speak, or write into the live line…") : t("Place your words here…")}
              />
              <ChatInputExtras scope="communion" size="2xs" withCall={false} disabled={loading && !liveOn} attachments={attachments} onAttachmentsChange={setAttachments} />
              <button type="submit" className="mq-send" disabled={!canSend} aria-label={t("Reflect")} data-testid="rc-send">
                <Send className="size-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
