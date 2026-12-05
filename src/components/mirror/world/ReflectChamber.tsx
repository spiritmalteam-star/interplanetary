"use client";

/* THE LIVING CRYSTAL CHAMBER — the Main Mirror's own room. A large standing mirror (the answer, in real text), the writing stone (the real
   composer), the Bridge and the Veil (the voice line, opened and closed only by the visitor's hand), and the harp (the music sanctuary).
   The conversation is the existing channel engine; the voice is the existing live call; the music is the existing Aether engine.
   Default is veiled: no microphone, no sound, until the visitor chooses. */

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Feather } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { TransmissionView } from "../TransmissionView";
import { AttachmentChips, ChatInputExtras } from "../ChatInputExtras";
import { hasPendingAttachments, type ChatAttachment } from "../attachments";
import { ReturnToLatest } from "./CrystalEmpty";
import { sharedArt } from "@/lib/mirror/crystal-worlds";

const LiveCall = dynamic(() => import("../LiveCall").then((m) => m.LiveCall), { ssr: false });
const MusicSanctuary = dynamic(() => import("./MusicSanctuary"), { ssr: false });

const ART = "/crystal-world/reflect";
type Voice = "veiled" | "bridge";

export default function ReflectChamber({ onBack, controls }: { onBack: () => void; controls: ReactNode }) {
  const t = useT();
  const session = useMirror((s) => s.sessions.interplanetary);
  const draft = session.draft;
  const setDraft = useMirror((s) => s.setDraft);
  const askMirror = useMirror((s) => s.askMirror);
  const [voice, setVoice] = useState<Voice>("veiled");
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

  const send = useCallback(() => {
    const q = useMirror.getState().sessions.interplanetary.draft.trim();
    if (!q || useMirror.getState().sessions.interplanetary.status === "loading") return;
    const carried = attachments.length ? attachments : undefined;
    setAttachments([]);
    void askMirror(q, carried);
    setDraft("");
  }, [askMirror, attachments, setDraft]);

  /* the Veil: the voice line closes (its microphone is released as it unmounts); the chamber, the words, the draft and any playing music stay */
  const veil = () => {
    setVoice("veiled");
    bridgeBtn.current?.focus();
  };

  const status = voice === "bridge" ? t("Bridge open · the call shows its own microphone state") : t("Veiled · microphone off");
  const sessionStatus = loading ? t("The mirror is reflecting…") : session.status === "error" ? t("The reflection could not finish.") : "";

  return (
    <div className="rc-room" data-testid="reflect-chamber" role="region" aria-label={t("The Living Mirror")}>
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

      <header className="rc-head">
        <button type="button" className="cw-hand" onClick={onBack} aria-label={t("Back to the mirror's fragments")} data-testid="rc-back">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sharedArt("back.webp")} alt="" aria-hidden="true" draggable={false} />
        </button>
        <div className="rc-title">
          <h1>{t("The Living Mirror")}</h1>
          <p className="rc-pill" role="status" data-testid="rc-voice-state" data-voice={voice}>
            <span className="rc-dot" aria-hidden="true" />
            {status}
          </p>
        </div>
        <div className="cw-config">{controls}</div>
      </header>

      <main className="rc-body">
        <section className="rc-mirror" aria-label={t("The mirror's answer")}>
          <div ref={scrollRef} className="rc-answer nice-scroll" data-testid="rc-answer">
            {empty ? (
              <div className="rc-welcome" data-testid="rc-welcome">
                <h2>{t("Welcome to the chamber.")}</h2>
                <p>{t("Here your words can take shape in the stillness. Write into the stone, or open the Bridge to speak aloud. The harp opens a sanctuary of imaginative sound.")}</p>
                <p className="rc-note">{t("The Mirror is an AI. Its words are for reflection and creativity — not medical, legal or financial advice, and not contact with anyone beyond this conversation.")}</p>
              </div>
            ) : (
              <TransmissionView />
            )}
          </div>
          <ReturnToLatest scrollRef={scrollRef} />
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
              rows={3}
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
            <p className="rc-sr" aria-live="polite">{sessionStatus}</p>
            {sessionStatus && <p className="rc-note" aria-hidden="true">{sessionStatus}</p>}
          </form>

          <nav className="rc-objects" aria-label={t("The chamber's instruments")}>
            <button ref={bridgeBtn} type="button" className="rc-object" aria-pressed={voice === "bridge"} onClick={() => setVoice("bridge")} data-testid="rc-bridge">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${ART}/bridge.webp`} alt="" aria-hidden="true" draggable={false} />
              <b>{t("Bridge")}</b>
              <small>{t("Open a voice line")}</small>
            </button>
            <button type="button" className="rc-object" onClick={veil} disabled={voice === "veiled"} data-testid="rc-veil">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${ART}/veil.webp`} alt="" aria-hidden="true" draggable={false} />
              <b>{t("Veil")}</b>
              <small>{voice === "veiled" ? t("Already veiled") : t("Close the line, stay")}</small>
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
      {/* the voice line mounts only when the visitor opens the Bridge; the call opens no microphone until its own orb is held, and releases it on close */}
      {voice === "bridge" && <LiveCall scope="communion" onClose={veil} />}
    </div>
  );
}
