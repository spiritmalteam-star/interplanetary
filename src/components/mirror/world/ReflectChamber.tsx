"use client";

/* THE LIVING MIRROR CHAMBER — one room of liquid mercury. The whole surface is a slow reflective fluid; the sphere floats in it and ripples with the
   real voice; two hands only: ENTANGLE opens the live line, SLEEP ends it. Beside them the conversation lies out as a transcript (spoken and typed,
   one thread), and a liquid stone below takes typed words — into the live line while it is open, into the Mirror's channel otherwise.
   Default is asleep: no microphone, no sound, until the visitor chooses. If the live line cannot open, the older voice line (the browser's ear and
   the house voice) stands behind it. Back and Configuration keep their places. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Check, Copy, Maximize2, Minimize2, Music2, Phone, PhoneOff, Send, UserRound, X } from "lucide-react";
import { MOSAIC_HIDDEN } from "@/lib/mirror/fragment-store";
import { useT } from "@/lib/i18n";
import { useMirror, type ChatMessage } from "@/lib/mirror-store";
import { AttachmentChips, ChatInputExtras } from "../ChatInputExtras";
import { hasPendingAttachments, type ChatAttachment } from "../attachments";
import { ReturnToLatest } from "./CrystalEmpty";
import { useChamberVoice, type Line } from "./useChamberVoice";
import { useMirrorLive, type SphereRead } from "./useMirrorLive";
import { LivingMirrorSphere } from "./LivingMirrorSphere";
import { extractVessel, elideFormingFence } from "@/lib/vessel/spec";
import { extractConstellation } from "@/lib/vessel/constellation";
import { isMiniMirrorKey, MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import { useMiniMirrors, type MiniTurn } from "@/lib/mirror/mini-mirror-store";
import { actionScope, asksForMusicInAether, readAction } from "@/lib/orb/mirror-actions";
import { OrbScopes, planetColor } from "./OrbScopes";
import { SuggestionRow } from "./orb/SuggestionRow";
import { OrbCables } from "./orb/OrbCables";
import { PenInk } from "./orb/PenInk";
import { MiniPlayer } from "./orb/MiniPlayer";
import { CodexLens } from "./codex/CodexLens";
import { TurnActions } from "./orb/TurnActions";
import { OrbBranches } from "./orb/OrbBranches";
import { BookMenu, readablePages } from "./orb/BookMenu";
import { useBookNarrator } from "@/lib/orb/book-narrator";
import { Channeling, StreamText, useScenesReady } from "./orb/Channeling";
import { VoiceBar } from "./orb/VoiceBar";
import { useHallPlayer } from "@/lib/orb/hall-player-store";
import { ensureSignedIn, isGuest, mayGrowBranches, openLockedScope, resumeNextStep } from "@/lib/orb/sign-in-gate";
import { ChromeContext } from "@/components/mirror/landing/CrystalChrome";
import { BookLamp } from "./orb/BookLamp";
import { readDraft, readPlace, writeDraft, writePlace } from "@/lib/orb/hall-place";
import { IllustratedText, IllustrateToggle, IllustrationLightbox, IllustrationRail, useLightbox } from "./orb/Illustrations";
import { ResearchTab } from "./orb/ResearchTab";
import { FusionTab } from "./orb/FusionTab";
import { fusionLabel } from "@/lib/mirror/hyperx-fusion";
import { useIllustrations } from "@/lib/mirror/illustrate-store";
import { illustratable } from "@/lib/mirror/illustrate-shared";
import { HallHistory, HallHistoryButton } from "./orb/HallHistory";
import { getShelf, saveShelf } from "@/lib/orb/hall-shelf";
import { ScopeTuner } from "./orb/ScopeTuner";
import { MemoryDoor } from "@/components/mirror/timelines/MemoryDoor";
import { Player, SongCard } from "./orb/AetherMusic";
import { useAetherSongs, type Song } from "@/lib/orb/aether-songs-store";
import { useMusicPlayer } from "@/lib/orb/music-player-store";
import { useScopeTune } from "@/lib/orb/scope-tune-store";
import { questionsFor, stageOf, useEvolution } from "@/lib/orb/evolution";
import { useOrbCables } from "@/lib/orb/orb-cables-store";
import { useOrbPrefs } from "@/lib/orb/orb-prefs-store";
import { MIRROR_BUSY, MIRROR_SPENT, useHouse } from "@/lib/house-store";
import { useOrbDoors } from "@/lib/orb/orb-doors";
import { TIER_RULES, type MembershipTier } from "@/lib/orb/orb-profile";
import { HallPicture } from "./HallPicture";
import { hallLayout, hallMode } from "@/lib/orb/hall-geometry";
import { useProfileNav } from "@/lib/mirror/profile-nav";

/* the Mirror's instruments (forming fences, constellation and vessel markers) are for the rooms that draw them — in the chamber only the words are shown, never the code beneath them */
const wordsOnly = (raw: string): string => {
  let out = extractVessel(extractConstellation(elideFormingFence(raw)).text).text;
  out = out.replace(/```[\s\S]*?(```|$)/g, "").replace(/<\/?[a-z][^>]*>/gi, "").replace(/\[\[[^\]]*\]\]/g, "");
  return out.replace(/\n{3,}/g, "\n\n").trim();
};
/* a finished answer is cleaned once and remembered: while the Mirror speaks or writes, the whole thread is read again many times a second */
const cleaned = new WeakMap<object, { raw: string; text: string }>();
const wordsOf = (m: { text: string }): string => {
  const kept = cleaned.get(m);
  if (kept && kept.raw === m.text) return kept.text;
  const text = wordsOnly(m.text);
  cleaned.set(m, { raw: m.text, text });
  return text;
};


/* THE BOOK NEVER ASKS TO GO ON (founder, 2026-12-17): if a page still ends by asking "shall I continue?" (in any of the house's
   languages), that closing question is not shown — the Book turns its own pages */
const CONTINUE_ASK = /(continu|proceed|go on|keep going|more pages|next pages|vazhd|më tej|me tej|fortfahr|weiter|doorgaan|verder|continuer|la suite|seguir|prosseguir|продолж|дальше|जारी|आगे|أكمل|نكمل|继续)/iu;
export function withoutContinueAsk(text: string): string {
  const paras = text.replace(/\s+$/u, "").split(/\n{2,}/u);
  const last = paras.at(-1)?.trim() ?? "";
  if (paras.length > 1 && last.length < 260 && /[?？؟]\s*["”»]?$/u.test(last) && CONTINUE_ASK.test(last)) return paras.slice(0, -1).join("\n\n");
  return text;
}

type Item = { id: string; role: "you" | "mirror"; text: string; at: number; pending?: boolean; song?: Song; pen?: boolean; fusion?: string[] };

/** the part of a reply the voice has already spoken, cut at a word's end */
function spokenPart(text: string, frac: number): string {
  if (frac >= 1) return text;
  const n = Math.floor(text.length * Math.max(0, frac));
  const cut = text.lastIndexOf(" ", n);
  return text.slice(0, cut > 0 ? cut : 0);
}

/** the Call / End button's row under the ring (px) */
const CALL_ROW = 50;

export default function ReflectChamber({ onBack, controls }: { onBack: () => void; controls: ReactNode }) {
  const t = useT();
  /* an answer that did not come: when the Mirror is resting, the chat says so (founder, 2026-12-26) */
  const houseMirror = useHouse((s) => s.mirror);
  const guestFirst = useHouse((s) => s.guestFirst);
  const guestFree = useMirror((s) => s.meStatus === "ready" && (!s.me || s.me.provider === "anon")) && guestFirst > 0;
  const tasteSpent = useHouse((s) => s.spent);
  const freeTaste = useHouse((s) => s.freeTaste);
  const failedWords = tasteSpent ? t(tasteSpent) : houseMirror === "busy" ? t(MIRROR_BUSY) : houseMirror === "spent" ? t(MIRROR_SPENT) : t("The reflection could not finish.");
  const session = useMirror((s) => s.sessions.interplanetary);
  const draft = session.draft;
  /* the words not yet sent stay in the writing stone, across a reload or a return from another app (founder, 2026-12-19) */
  useEffect(() => {
    if (!useMirror.getState().sessions.interplanetary.draft) {
      const kept = readDraft();
      if (kept) useMirror.getState().setDraft(kept);
    }
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => writeDraft(draft), 250);
    return () => window.clearTimeout(id);
  }, [draft]);
  /* leaving for another app or tab: keep the words at once (the phone may close the page before any timer runs) */
  useEffect(() => {
    const flush = () => writeDraft(useMirror.getState().sessions.interplanetary.draft);
    const onHide = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);
  const setDraft = useMirror((s) => s.setDraft);
  const askMirror = useMirror((s) => s.askMirror);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [composing, setComposing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const sphereRef = useRef<HTMLDivElement>(null);
  /* the hall's geometry: where the Orb floats and where the platform stands on this screen, as CSS variables */
  const rootRef = useRef<HTMLDivElement>(null);
  const [hallVars, setHallVars] = useState<Record<string, string>>({});
  /* the suggestions stand in their own row under the header (phones, short side views) or beside the ring (wide screens) */
  const [rowMode, setRowMode] = useState(true);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply = () => {
      const L = hallLayout(el.clientWidth, el.clientHeight);
      const W = el.clientWidth;
      const H = el.clientHeight;
      const mode = hallMode(W, H);
      const stacked = mode === "stack";
      /* THE MIRROR RING (founder, 2026-12-20 — the ring brief): a square stage around the Orb — the luminous circle at 84% of it,
         the planets' centres at 33%, the Orb about 36% wide — sized to the room between the suggestions row and the chat */
      const headB = Math.round(el.querySelector(".rc-head")?.getBoundingClientRect().bottom ?? 0) - Math.round(el.getBoundingClientRect().top) || 60;
      const short = H < 640;
      const rowH = short ? 46 : 54;
      const rowTop = headB + 2;
      let S: number, cx: number, cy: number, talkTop = 0, row = stacked, rowLeft = 8, rowRight = W - 8;
      if (stacked) {
        const top0 = rowTop + rowH + 12;
        /* the chat's own top (its old law), then moved down only as far as the ring needs and the chat can give */
        const natural = Math.min(H - 10 - 1.25 * (H - 6 - L.platBottom), H - 298);
        const S0 = Math.min(W - 12, 460);
        const minChat = short ? 196 : 236;
        /* the circle (84% of the stage) and the Call button under it share the room down to the chat */
        talkTop = Math.round(Math.min(Math.max(natural, top0 + S0 * 0.84 + CALL_ROW + 6), H - minChat));
        const room = talkTop - 6 - top0;
        S = Math.max(170, Math.min(W - 12, (room - CALL_ROW) / 0.84));
        cx = W / 2;
        cy = top0 + S * 0.42 + Math.max(0, room - (S * 0.84 + CALL_ROW)) / 2;
      } else {
        /* wide screens and a phone on its side: the chat stands at the right; the row and the ring share the room at its left */
        const talk = el.querySelector(".mq-talk")?.getBoundingClientRect();
        const talkLeft = talk && talk.width > 0 ? talk.left - el.getBoundingClientRect().left : W * 0.62;
        row = true;
        rowRight = talkLeft - 10;
        const top0 = rowTop + rowH + 12;
        const bottom0 = H - 10;
        const room = bottom0 - top0;
        S = Math.max(170, Math.min((room - CALL_ROW) / 0.84, talkLeft - 28, 680));
        cx = talkLeft / 2;
        cy = top0 + S * 0.42 + Math.max(0, room - (S * 0.84 + CALL_ROW)) / 2;
      }
      S = Math.round(S);
      const orbD = Math.round(S * 0.36);
      setHallVars({
        "--orb-x": `${Math.round(cx)}px`,
        "--orb-y": `${Math.round(cy)}px`,
        "--orb-d": `${orbD}px`,
        "--ring-s": `${S}px`,
        "--ring-r": `${Math.round(S * 0.33)}px`,
        "--call-top": `${Math.round(cy + S * 0.42 + 8)}px`,
        "--row-top": `${rowTop}px`,
        "--row-h": `${rowH}px`,
        "--row-left": `${rowLeft}px`,
        "--row-w": `${Math.max(0, rowRight - rowLeft)}px`,
        ...(stacked ? { "--talk-top": `${talkTop}px` } : {}),
        "--plat-top": `${L.platTop}px`,
        "--plat-bottom": `${L.platBottom}px`,
      });
      setRowMode(row);
      el.dataset.hall = L.hall;
      el.dataset.layout = mode;
    };
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /* the standing channel's open floor IS the Mirror (the store's own law); standing in the chamber makes it the active one before the first paint */
  useLayoutEffect(() => {
    useMirror.getState().setMode("interplanetary");
  }, []);
  /* THE ORB'S SCOPES — null is the central Mirror; a key turns the chamber to one mini Mirror (its colour, tone, voice and own thread) */
  const [scope, setScope] = useState<MiniMirrorKey | null>(() => {
    /* THE SAME PLACE ON RETURN (founder, 2026-12-19): the Mirror that was open comes back */
    if (typeof window === "undefined") return null;
    const k = readPlace().scope;
    return k && isMiniMirrorKey(k) ? k : null;
  });
  const scopeRef = useRef<MiniMirrorKey | null>(null);
  scopeRef.current = scope;
  const mini = scope ? MINI_BY_KEY[scope] : null;
  const hydrateMini = useMiniMirrors((s) => s.hydrate);
  useEffect(() => hydrateMini(), [hydrateMini]);
  const miniThread = useMiniMirrors((s) => (scope ? s.threads[scope] : undefined));
  const miniBusy = useMiniMirrors((s) => (scope ? !!s.busy[scope] : false));
  const askMini = useMiniMirrors((s) => s.ask);
  const loading = scope ? miniBusy : session.status === "loading";
  const lang = useMirror((s) => s.language);
  const miniRecent = useCallback(() => {
    const k = scopeRef.current;
    if (!k) return "";
    const turns = (useMiniMirrors.getState().threads[k] ?? []).filter((x) => !x.pending && !x.failed).slice(-6);
    return turns.map((x) => `${x.role === "you" ? "Visitor" : "Mirror"}: ${x.text.slice(0, 380)}`).join("\n").slice(0, 2400);
  }, []);
  /* a live line refused in its first moments (the engine's spending cap, a dropped door): members continue at once on the house line */
  const lostToHouse = useRef<() => void>(() => undefined);
  const live = useMirrorLive({ lang, scope, recent: scope ? miniRecent : undefined, onLost: () => lostToHouse.current() });
  const liveOn = live.status === "live";
  const liveOnRef = useRef(false);
  liveOnRef.current = liveOn;
  const liveSendRef = useRef(live.sendText);
  liveSendRef.current = live.sendText;
  /* in the Aether another song can be asked for while it still answers (founder, 2026-12-29) */
  const aetherOther = useScopeTune((s) => s.tunes.aether.genre === "other");
  const canSend = draft.trim().length > 0 && (liveOn || !loading || (scope === "aether" && asksForMusicInAether(draft.trim(), aetherOther))) && !hasPendingAttachments(attachments);

  /* the router itself is defined further down (it needs the Orb's own turning); send and askNow reach it through this ref */
  const actRef = useRef<(text: string) => boolean>(() => false);
  /* entering a Mirror by a cable or the ring goes through this (the Book opens on a fresh page) */
  const enterRef = useRef<(k: MiniMirrorKey | null) => void>(() => undefined);
  const treeNext = useRef(false);
  const treeSince = useRef(0);
  const treeFor = useRef<MiniMirrorKey | null>(null);

  /* the Aether's "Other — my prompt only": any description of music composes (founder, 2026-12-19) */
  const aetherPromptOnly = () => {
    const ts = useScopeTune.getState();
    if (!ts.loaded) ts.hydrate();
    return useScopeTune.getState().tunes.aether.genre === "other";
  };
  const composeWhileBusy = (k: MiniMirrorKey, words: string) => {
    if (k !== "aether" || !asksForMusicInAether(words, aetherPromptOnly())) return false;
    void useAetherSongs.getState().compose(words, useScopeTune.getState().tunes.aether, useMirror.getState().language);
    return true;
  };
  const send = useCallback(() => {
    const q = useMirror.getState().sessions.interplanetary.draft.trim();
    if (!q) return;
    /* while the live line is open, the stone speaks INTO it (the Mirror answers aloud) */
    if (liveOnRef.current) {
      if (liveSendRef.current(q)) setDraft("");
      return;
    }
    /* THE MIRROR ACTS: a clear request ("make me a song…") is carried out at once, in the Mirror it belongs to */
    if (actRef.current(q)) {
      setDraft("");
      setAttachments([]);
      return;
    }
    /* a mini Mirror answers from its own thread, streaming */
    const k = scopeRef.current;
    if (k) {
      if (useMiniMirrors.getState().busy[k]) {
        /* THE NEXT SONG DOES NOT WAIT (founder, 2026-12-29): while the Aether is still speaking, another song can already be asked for */
        if (composeWhileBusy(k, q)) setDraft("");
        return;
      }
      /* THE AETHER COMPOSES WHEN ASKED (founder, 2026-12-13): a request for music becomes a song inside the chat, with the sound
         panel's choices, while the Aether speaks as the one channeling it; talk about music stays talk */
      const song = k === "aether" && asksForMusicInAether(q, aetherPromptOnly());
      void useMiniMirrors.getState().ask(k, q, useMirror.getState().language, { composing: song });
      if (song) {
        const ts = useScopeTune.getState();
        if (!ts.loaded) ts.hydrate();
        void useAetherSongs.getState().compose(q, useScopeTune.getState().tunes.aether, useMirror.getState().language);
      }
      setDraft("");
      setAttachments([]);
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
    lang: live.voiceLang,
    reflecting: loading,
    persona: () => (scopeRef.current === "healx" ? "healx" : scopeRef.current === "hyperx" ? "hyperx" : scopeRef.current === "akashic" ? "akashic" : scopeRef.current === "book" ? "book" : "mirror"),
    name: mini ? t(mini.name) : t("The Mirror"),
    onFinal: (text) => {
      const m = useMirror.getState();
      const cur = m.sessions.interplanetary.draft;
      m.setDraft(cur ? `${cur} ${text}` : text);
      window.setTimeout(send, 0);
    },
  });
  const { subscribeLevel } = voice;
  useEffect(() => {
    lostToHouse.current = () => {
      if (!isGuest()) void voice.bridge();
    };
  });
  const levelNow = useRef(0);
  useEffect(() => subscribeLevel((v) => { levelNow.current = v; }), [subscribeLevel]);
  const lineRef = useRef(voice.line);
  lineRef.current = voice.line;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  const { read: readLive } = live;
  /* the sphere and the room read the live line's real levels; without it, the older line's level (and a soft pulse while the Mirror reflects) */
  const readSphere = useCallback((): SphereRead => {
    /* ENTANGLED, THE ORB IS ALIVE (founder, 2026-12-13): while the line is open it never sits still — a living breath under its voice */
    if (liveOnRef.current) {
      const r = readLive();
      const breath = 0.16 + 0.09 * Math.sin(performance.now() / 360) + 0.05 * Math.sin(performance.now() / 137);
      return { ...r, low: Math.max(r.low, breath), mid: Math.max(r.mid, breath * 0.7) };
    }
    const l = levelNow.current;
    const line = lineRef.current;
    /* THE AETHER CHANNELS (founder, 2026-12-13): while it speaks, while a song is being composed and while its music plays, the orb
       moves with a song's pulse — a beat, a swell and a shimmer above them */
    if (scopeRef.current === "aether" && line !== "speaking" && line !== "listening" && line !== "speaking-user") {
      const now = performance.now();
      const composing = useAetherSongs.getState().songs.some((sg) => (sg.status === "asking" || sg.status === "rendering") && Date.now() - sg.at < 15 * 60_000);
      const playing = useMusicPlayer.getState().playing;
      if (composing || playing || loadingRef.current) {
        const beat = Math.pow(Math.max(0, Math.sin(now / 290)), 6);
        const swell = 0.5 + 0.5 * Math.sin(now / 1900);
        const shimmer = 0.5 + 0.5 * Math.sin(now / 97) * Math.sin(now / 233);
        const k = playing ? 1 : 0.75;
        return { low: k * (0.2 + 0.32 * beat + 0.1 * swell), mid: k * (0.16 + 0.2 * swell + 0.1 * beat), high: k * (0.1 + 0.22 * shimmer), mode: "speaking" };
      }
    }
    const mode = line === "speaking" ? "speaking" : line === "listening" || line === "speaking-user" ? "listening" : "idle";
    const pulse = loadingRef.current ? 0.22 + 0.12 * Math.sin(performance.now() / 420) : 0;
    return { low: Math.max(l, pulse), mid: l * 0.8 + pulse * 0.6, high: l * 0.6, mode };
  }, [readLive]);

  /* the older voice line reads a mini Mirror's finished reply aloud too */
  /* (founder, 2026-12-19: HyperX took too long to answer by voice) the reply is read while it is still being written — only
     replies that began after the line opened, so opening the line never re-reads an old answer */
  const lastMini = useRef("");
  const voiceSince = useRef(0);
  const { open: voiceOpen, feed: voiceFeed } = voice;
  useEffect(() => {
    if (voiceOpen) voiceSince.current = Date.now();
  }, [voiceOpen]);
  useEffect(() => {
    const m = (miniThread ?? []).at(-1);
    if (!voiceOpen || !m || m.role !== "mirror" || m.id === lastMini.current || m.at < voiceSince.current) return;
    const finished = !m.pending;
    voiceFeed(m.id, m.failed ? "" : m.text, finished);
    if (finished) lastMini.current = m.id;
  }, [miniThread, voiceOpen, voiceFeed]);

  /* THE CENTRAL MIRROR SPEAKS FROM ITS FIRST PARAGRAPH (founder, 2026-12-29: "same as when Google was in charge"): while the older
     line is open its reply is read as it is written, and closed when the finished one arrives (or when none came) */
  const lastReply = useRef(session.messages.at(-1)?.id ?? "");
  const feeding = useRef<{ id: string; text: string } | null>(null);
  useEffect(() => {
    if (!voiceOpen) {
      feeding.current = null;
      lastReply.current = session.messages.at(-1)?.id ?? "";
      return;
    }
    const m = session.messages.at(-1);
    const words = wordsOnly(session.streamText ?? ""); // the voice reads what is shown, never the code beneath it
    if (loading && !scope && session.activeId && session.activeId !== lastReply.current && words.trim()) {
      feeding.current = { id: session.activeId, text: words };
      voiceFeed(session.activeId, words, false);
      return;
    }
    if (loading) return;
    if (m && m.id !== lastReply.current) {
      lastReply.current = m.id;
      feeding.current = null;
      voiceFeed(m.id, m.failed ? "" : wordsOf(m), true);
      return;
    }
    if (feeding.current) {
      const f = feeding.current;
      feeding.current = null;
      voiceFeed(f.id, f.text, true);
    }
  }, [session.messages, session.streamText, session.activeId, loading, scope, voiceOpen, voiceFeed]);

  /* spoken turns on a mini Mirror's live line join that scope's own thread (its memory for the next written ask) */
  const spokenSeen = useRef(0);
  useEffect(() => {
    const k = scopeRef.current;
    const fresh = live.turns.slice(spokenSeen.current);
    spokenSeen.current = live.turns.length;
    if (k) for (const u of fresh) useMiniMirrors.getState().addSpoken(k, u.user ?? "", u.mirror ?? "", u.at);
    /* SPOKEN REQUESTS ACT TOO (founder, 2026-12-16): in the Aether a spoken "make me a song" is composed while the voice goes on;
       anywhere else a direct spoken ask for another Mirror ("make me a song", "write me a book", "take me to HealX") ends the
       voice line and carries the words there in writing — exactly like typing them. */
    const said = fresh.map((u) => u.user ?? "").filter(Boolean).at(-1) ?? "";
    if (!said) return;
    const lang = useMirror.getState().language;
    if (k === "aether" && asksForMusicInAether(said, aetherPromptOnly())) {
      const ts = useScopeTune.getState();
      if (!ts.loaded) ts.hydrate();
      void useAetherSongs.getState().compose(said, useScopeTune.getState().tunes.aether, lang);
      return;
    }
    const action = readAction(said);
    const target = action ? actionScope(action) : null;
    if (action && action.kind !== "tree" && target && target !== k) {
      live.close();
      window.setTimeout(() => actRef.current(said), 350);
    }
  }, [live.turns]);

  /* ENTANGLE opens the live line (falling back to the older one); SLEEP ends whichever is open */
  const entangle = async () => {
    /* the talking orb is for signed-in visitors: a guest meets the sign-in room (founder, 2026-12-14) */
    if (!(await ensureSignedIn("Sign in or create a free account to talk with the Mirror by voice.", { kind: "voice" }))) return;
    /* HYPERX LISTENS THROUGH THE HOUSE LINE (founder, 2026-12-19): the live line is a quick spoken conversation (three to six
       sentences, its own model) — in HyperX the spoken words are written to HyperX itself (Z.ai's long analysis) and Google reads
       the answer aloud */
    if (scopeRef.current === "hyperx") {
      if (!isGuest()) void voice.bridge();
      return;
    }
    const ok = await live.open();
    /* the older line is a fallback for members only — a refused guest never gets a listening orb, and a Mirror whose voice the
       plan does not open is not opened another way */
    if (!ok && !isGuest() && !live.wasLocked()) void voice.bridge();
  };
  const sleep = () => {
    if (liveOnRef.current || live.status === "connecting") live.close();
    if (voice.open) voice.veil();
  };
  const awake = liveOn || voice.open;
  /* the hand feels it too: a short pulse the moment the line turns live (where the device can vibrate) */
  const wasAwake = useRef(false);
  useEffect(() => {
    if (awake && !wasAwake.current) {
      try {
        navigator.vibrate?.([35, 45, 70]);
      } catch {
        /* no vibration on this device */
      }
    }
    wasAwake.current = awake;
  }, [awake]);
  /* turning the orb to another Mirror closes the open line (its voice and memory belong to the scope it was opened in) */
  const choose = useCallback(
    (k: MiniMirrorKey | null) => {
      if (k === scopeRef.current) return;
      if (liveOnRef.current || live.status === "connecting") live.close();
      if (voice.open) voice.veil();
      spokenSeen.current = live.turns.length;
      useOrbCables.getState().clear();
      setScope(k);
    },
    [live, voice]
  );
  const busy = live.status === "connecting" || voice.line === "requesting";

  /* THE ORB'S CABLES — after each finished reply, lines open beside the Orb (an idea, new paths, a guiding scope). What may show:
     the visitor's own switch (Settings → Cables) and, when the founder's tiers are on, what the tier allows. */
  const stageRef = useRef<HTMLElement | null>(null);
  const cablesOn = useOrbPrefs((s) => s.prefs.hudModeEnabled);
  /* the hall's light: light by default, dark when chosen (read after mount, so the first paint matches the server's) */
  const darkPref = useOrbPrefs((s) => s.prefs.darkHall === true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && darkPref;
  const doorsEnforced = useOrbDoors((s) => s.enforced);
  const doorsTier = useOrbDoors((s) => s.tier);
  const doorsTrial = useOrbDoors((s) => s.trial);
  useEffect(() => {
    void useOrbDoors.getState().load();
  }, []);
  const cableKinds = useMemo(() => {
    if (!cablesOn) return [] as const;
    const tier: MembershipTier = doorsEnforced && doorsTier in TIER_RULES ? (doorsTier as MembershipTier) : "member_plus";
    return TIER_RULES[tier].cables;
  }, [cablesOn, doorsEnforced, doorsTier]);
  /* A TOUCHED SUGGESTION ASKS AT ONCE (founder): no waiting for the send button. It goes straight to the line that is open
     (the live voice, the scope, or the central Mirror); while the Mirror is still answering, it waits and is asked the moment
     the answer is done. The writing stone keeps whatever the visitor had typed. */
  const waitingAsk = useRef<string | null>(null);
  const askNow = useCallback(
    (q: string) => {
      const text = q.trim();
      if (!text) return;
      if (liveOnRef.current && liveSendRef.current(text)) return;
      if (actRef.current(text)) return;
      const k = scopeRef.current;
      const lang = useMirror.getState().language;
      if (k) {
        if (useMiniMirrors.getState().busy[k]) {
          if (composeWhileBusy(k, text)) return;
          waitingAsk.current = text;
          return;
        }
        const song = k === "aether" && asksForMusicInAether(text, aetherPromptOnly());
        void useMiniMirrors.getState().ask(k, text, lang, { composing: song });
        if (song) {
          const ts = useScopeTune.getState();
          if (!ts.loaded) ts.hydrate();
          void useAetherSongs.getState().compose(text, useScopeTune.getState().tunes.aether, lang);
        }
        return;
      }
      if (useMirror.getState().sessions.interplanetary.status === "loading") {
        waitingAsk.current = text;
        return;
      }
      void askMirror(text);
    },
    [askMirror]
  );
  useEffect(() => {
    if (loading || !waitingAsk.current) return;
    const q = waitingAsk.current;
    waitingAsk.current = null;
    askNow(q);
  }, [loading, askNow]);
  useEffect(() => {
    waitingAsk.current = null;
  }, [scope]);
  const askFromCable = askNow;
  /* THE EVOLVING SUGGESTIONS (founder): wide screens hold a second column of suggestions; they change every 45 seconds and grow
     with the visitor's own walk (src/lib/orb/evolution.ts — kept on this device only, counts never words, never sent) */
  const me = useMirror((s) => s.me);
  useEffect(() => {
    useEvolution.getState().bind(me && me.provider !== "anon" ? me.email : null);
  }, [me]);
  const stage = useEvolution((s) => stageOf(s.walk.score));
  const [round, setRound] = useState(() => Math.floor(Date.now() / 45000));
  useEffect(() => {
    const id = window.setInterval(() => setRound(Math.floor(Date.now() / 45000)), 5000);
    return () => window.clearInterval(id);
  }, []);
  const idleChips = useMemo(() => {
    const qs = questionsFor(stage, round, 14).map((q) => ({ text: t(q) }));
    if (scope) return qs;
    const doors: MiniMirrorKey[] = ["akashic", "book", "aether", "healx", "manifest", "hyperx", "invent", "particlex", "interplanetary", "evolvemed"];
    const pick = doors.slice(round % doors.length).concat(doors.slice(0, round % doors.length)).slice(0, 6);
    /* a guide after every second question, so the free space holds both (founder, 2026-12-17: more cables, guides included) */
    const out: { text: string; scope?: MiniMirrorKey }[] = [];
    qs.forEach((q, i) => {
      out.push(q);
      if (i % 2 === 1 && pick[(i - 1) / 2]) out.push({ text: "", scope: pick[(i - 1) / 2] });
    });
    return out;
  }, [scope, t, stage, round]);
  /* SUGGESTIONS ON ENTRY AS BRANCHES (founder, 2026-12-14): when the hall (or a scope) is still empty, the Orb's cables open for
     EVERY visitor — even with the HUD off — and carry introductions: questions to begin with, things the Mirror can create (a
     song, a book) and focused Mirrors to visit. Inside a scope they carry that scope's own first questions. They change every
     45 seconds; a touch asks at once. Once the visitor has spoken they rest (unless the visitor keeps the cables on). */
  const introChips = useMemo(() => {
    if (scope) {
      const m = MINI_BY_KEY[scope];
      return (m?.starters ?? []).map((q) => ({ text: t(q) }));
    }
    const DO = [
      "Make me a calm song for sleep",
      "Write me a short book about the stars",
      "Create a song about the sea",
      "Write a book about courage",
      "Make me a song for a fresh morning",
      "Write me a gentle book about healing",
      "Compose music for deep focus",
      "Write me a book about a lost civilisation",
      "Make me a song about home",
      "Write me a tale for a curious child",
    ];
    const doors: MiniMirrorKey[] = ["akashic", "healx", "book", "aether", "manifest", "invent", "interplanetary", "particlex", "hyperx", "evolvemed"];
    const qs = questionsFor(stage, round, 12).map((q) => ({ text: t(q) }));
    const make = (i: number) => ({ text: t(DO[(round * 2 + i) % DO.length]) });
    const door = (i: number) => ({ text: "", scope: doors[(round * 2 + i) % doors.length] });
    /* the nearest places hold one of each kind: a question, something to create, a Mirror to visit — then more of each,
       for the free space (founder, 2026-12-17) */
    const out: { text: string; scope?: MiniMirrorKey }[] = [];
    for (let i = 0; i < 6; i++) {
      if (qs[i * 2]) out.push(qs[i * 2]);
      if (i < 5) out.push(make(i));
      if (i < 6) out.push(door(i));
      if (qs[i * 2 + 1]) out.push(qs[i * 2 + 1]);
    }
    return out;
  }, [scope, t, stage, round]);
  const openScopeFromCable = useCallback(
    (k: MiniMirrorKey) => {
      if (useOrbDoors.getState().isOpen(k)) return enterRef.current(k);
      openLockedScope(k, t(MINI_BY_KEY[k].name));
    },
    [choose, t]
  );

  /** the Book's own replies, in order */
const bookTurnsOf = (thread: MiniTurn[] | undefined, scope: string | null): MiniTurn[] =>
  scope === "book" ? (thread ?? []).filter((x) => x.role === "mirror" && !x.failed) : [];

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
  const liveLabel = live.status === "connecting" ? LABEL.requesting : live.held ? t("On hold · speak to continue") : live.mode === "speaking" ? LABEL.speaking : live.mode === "listening" ? LABEL["speaking-user"] : LABEL.listening;
  const status = liveOn || live.status === "connecting" ? liveLabel : loading ? LABEL.reflecting : LABEL[voice.line];

  /* THE TRANSCRIPT — typed and spoken turns in one thread, in the order they happened */
  /* every visit to the chamber begins on a clean floor: only what is said while the chamber stands is shown (the older keepings stay safe in the store, never poured back in) */
  /* THE CHAMBER SHOWS WHAT IS SAID HERE — the messages that already existed when the chamber opened stay behind; everything said
     after joins the thread. Decided by WHICH messages existed (their ids), never by comparing clocks: a reply's time comes from the
     server, and a device clock a few seconds ahead used to hide a finished reply a moment after it appeared. */
  /* WORDS IN STEP WITH THE VOICE (the house voice line): while a reply is read aloud, its words appear as they are spoken */
  const [voiceTick, setVoiceTick] = useState(0);
  const voicing = voice.voicing;
  useEffect(() => {
    if (!voice.open) return;
    const id = window.setInterval(() => {
      const v = voicing();
      const k = v ? (v.phase === "done" ? -1 : Math.round(v.frac * 400)) : -2;
      setVoiceTick((p) => (p === k ? p : k));
    }, 120);
    return () => window.clearInterval(id);
  }, [voice.open, voicing]);
  const voiced = useCallback(
    (raw: string, shown: string): { text: string; pending: boolean } | null => {
      if (!voice.open) return null;
      const v = voicing();
      if (!v || v.text !== raw || v.phase === "done") return null;
      return v.phase === "waiting" ? { text: "…", pending: true } : { text: spokenPart(shown, v.frac) || "…", pending: true };
    },
    // voiceTick re-reads the voice's progress
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [voice.open, voicing, voiceTick]
  );

  /* THE AETHER'S SONGS and the ONE PLAYER: leaving the Aether and HealX stops the music (founder) */
  useScenesReady();
  const songs = useAetherSongs((s) => s.songs);
  useEffect(() => useAetherSongs.getState().hydrate(), []);
  /* THE PLAYER LIVES IN THE AETHER'S CHAT ONLY (founder, 2026-12-13); the house player opens from "Music" in the hall's settings.
     Nothing plays by itself on entering. Leaving the Aether stops its songs; music started from the house player plays on. */
  const musical = scope === "aether";
  const hallPlayerOpen = useHallPlayer((s) => s.open);
  const [threadAway, setThreadAway] = useState(false);
  /* THE CODEX IS THE INTERPLANETARY MIRROR (founder, 2026-12-17): there is no separate Interplanetary chat — entering
     Interplanetary IS the Codex, and its only conversations are each civilisation's and entity's own bridge. Closing the Codex
     returns to the central Mirror. */
  /* A NEW EXPERIENCE BEGINS IN SILENCE (founder, 2026-12-17): entering any Mirror (the Book, the Akashic, every scope) pauses
     whatever music was playing — it stays paused until the visitor presses play again (the mini player at the top keeps the
     song, so one touch brings it back). The Aether is music itself and keeps its own player. */
  const scopeSeen = useRef(scope);
  useEffect(() => {
    if (scopeSeen.current === scope) return;
    scopeSeen.current = scope;
    if (scope && scope !== "aether") useMusicPlayer.getState().pause();
    setThreadAway(false);
  }, [scope]);
  useEffect(() => {
    const from = useMusicPlayer.getState().current?.setId;
    if (!musical && from !== "house" && from !== "hall") useMusicPlayer.getState().stop();
  }, [musical]);
  /* THE PLAYER FOLDED AWAY (founder, 2026-12-29): in the Aether the player waits inside one small button beside the history, so
     the conversation keeps the room. It opens by itself the moment a song is asked for or arrives, and the same button folds it
     back. The music itself never stops when it folds — the house has one audio element, outside this screen. */
  const [playerOpen, setPlayerOpen] = useState(false);
  useEffect(() => {
    if (!musical) return;
    const mark = (list: Song[]) => list.map((sg) => `${sg.localId}:${sg.status}`).join("|");
    let seen = mark(useAetherSongs.getState().songs);
    return useAetherSongs.subscribe((st) => {
      const now = mark(st.songs);
      if (now === seen) return;
      seen = now;
      setPlayerOpen(true);
    });
  }, [musical]);
  const songMaking = musical && songs.some((sg) => (sg.status === "asking" || sg.status === "rendering") && Date.now() - sg.at < 15 * 60_000);
  useEffect(() => () => useMusicPlayer.getState().stop(), []);
  /* THE VOICE COMES FIRST: while a call is live or the Mirror speaks aloud, the music steps back to a whisper */
  const duckOn = useOrbPrefs((s) => s.prefs.audioDuckingEnabled !== false);
  const voiceSpeaking = voice.line === "speaking" || voice.line === "listening" || voice.line === "speaking-user";
  useEffect(() => {
    const narrating = useBookNarrator.getState().status === "playing" || useBookNarrator.getState().status === "loading";
    useMusicPlayer.getState().setDuck(duckOn && (liveOn || voiceSpeaking) ? 0.1 : narrating ? 0.12 : 1);
  }, [duckOn, liveOn, voiceSpeaking]);

  /* (founder, 2026-12-19) the hall IS the home now: the conversation restored on return is shown, never hidden — the old
     "before" filter dated from when the hall was a room entered from elsewhere, and made every return look like a new chat */
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    if (scope) {
      /* a mini Mirror shows its own whole thread (spoken turns already joined it) */
      for (const x of miniThread ?? []) {
        if (x.pending && !x.text) continue;
        if (x.hidden) continue; // the Book turning its own pages: never shown as a visitor's line
        const sv = x.role === "mirror" && !x.failed ? voiced(x.text, x.text) : null;
        const shown = scope === "book" && x.role === "mirror" && !x.failed ? withoutContinueAsk(x.text) : x.text;
        out.push({ id: x.id, role: x.role, text: sv ? sv.text : x.failed ? t(x.text) : shown, at: x.at, pending: sv ? true : x.pending, ...(x.pen ? { pen: true } : {}), ...(x.fusion ? { fusion: x.fusion } : {}) });
      }
      if (liveOn && live.caption.user) out.push({ id: "now-u", role: "you", text: live.caption.user, at: Infinity, pending: true });
      if (liveOn && live.caption.mirror) out.push({ id: "now-m", role: "mirror", text: live.caption.mirror, at: Infinity, pending: true });
      if (!liveOn && voice.open && voice.partial) out.push({ id: "now-v", role: "you", text: voice.partial, at: Infinity, pending: true });
      if (scope === "aether") for (const sg of songs) out.push({ id: `song-${sg.localId}`, role: "mirror", text: "", at: sg.at + 2, song: sg });
      out.sort((a, b) => a.at - b.at);
      if (miniBusy && !(miniThread ?? []).some((x) => x.pending && x.text)) out.push({ id: "now-r", role: "mirror", text: "…", at: Infinity, pending: true });
      return out;
    }
    for (const m of session.messages) {
      const at = Date.parse(m.createdAt) || 0;
      if (m.query?.trim()) out.push({ id: `${m.id}-q`, role: "you", text: m.query.trim(), at });
      const text = m.failed ? failedWords : wordsOf(m);
      const sv = !m.failed && text ? voiced(m.text, text) : null;
      if (text) out.push({ id: `${m.id}-a`, role: "mirror", text: sv ? sv.text : text, at: at + 1, ...(sv ? { pending: true } : {}) });
    }
    live.turns.forEach((u, i) => {
      if (u.user) out.push({ id: `lv${u.at}-${i}-u`, role: "you", text: u.user, at: u.at - 1 });
      if (u.mirror) out.push({ id: `lv${u.at}-${i}-m`, role: "mirror", text: u.mirror, at: u.at });
    });
    out.sort((a, b) => a.at - b.at);
    /* what is being said right now stays at the foot */
    if (liveOn && live.caption.user) out.push({ id: "now-u", role: "you", text: live.caption.user, at: Infinity, pending: true });
    if (liveOn && live.caption.mirror) out.push({ id: "now-m", role: "mirror", text: live.caption.mirror, at: Infinity, pending: true });
    if (!liveOn && voice.open && voice.partial) out.push({ id: "now-v", role: "you", text: voice.partial, at: Infinity, pending: true });
    /* THE WORDS STAND AT ONCE: the question the moment it is sent, the answer as it is written — under the very ids the finished
       exchange will carry, so nothing jumps when it lands */
    if (!liveOn && loading) {
      const id = session.activeId ?? "now";
      const asked = session.activeQuery.trim();
      if (asked) out.push({ id: `${id}-q`, role: "you", text: asked, at: Infinity });
      out.push({ id: `${id}-a`, role: "mirror", text: wordsOnly(session.streamText ?? "") || "…", at: Infinity, pending: true });
    }
    return out;
  }, [scope, miniThread, miniBusy, session.messages, session.activeId, session.activeQuery, session.streamText, live.turns, live.caption, liveOn, loading, voice.open, voice.partial, t, voiced, songs]);

  /* THE BOOK TURNS ITS OWN PAGES (founder, 2026-12-16): no "shall we continue?" — the Book writes two pages, then two more by
     itself, and stays three pages ahead of the reader: at page 3 it writes 5–6, at page 5 it writes 7–8, and so on. The reader's
     page is read from the scroll (the reply in the middle of the view, its first or second half). Only after a reply that really
     wrote pages, never while something else is talking, and the "Proceed" asks are hidden from the thread. */
  const PAGE_LINE = /^\s*[—–-]{1,3}\s*[\p{L}]+\s+\d{1,4}\s*[—–-]{1,3}\s*$/gmu;
  const pagesIn = (text: string) => (text.match(PAGE_LINE) ?? []).length || (text.split(/\s+/).length > 260 ? 2 : text.split(/\s+/).length > 120 ? 1 : 0);
  const [scrolledTo, setReaderPage] = useState(1);
  /* LISTENING IS READING TOO (founder, 2026-12-29: "the story and the continuation", with the screen off): the page being told counts as the
     page being read, so the Book goes on writing ahead — while someone still listens (an hour after the last touch it stops) */
  const toldId = useBookNarrator((s) => s.pageId);
  const readerPage = useMemo(() => {
    if (!toldId || !useBookNarrator.getState().listening()) return scrolledTo;
    let n = 0;
    for (const x of bookTurnsOf(miniThread, scope)) {
      n += pagesIn(x.text);
      if (x.id === toldId) return Math.max(scrolledTo, n);
    }
    return scrolledTo;
  }, [scrolledTo, toldId, miniThread, scope]);
  const bookTurns = useMemo(() => bookTurnsOf(miniThread, scope), [scope, miniThread]);
  const bookWritten = useMemo(() => bookTurns.reduce((n, x) => n + (x.pending ? 0 : pagesIn(x.text)), 0), [bookTurns]);
  useEffect(() => {
    if (scope !== "book") return;
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const mid = el.getBoundingClientRect().top + el.clientHeight / 2;
      let page = 1;
      let base = 0;
      for (const turn of bookTurns) {
        const art = el.querySelector<HTMLElement>(`[data-turn="${turn.id}"]`);
        const n = pagesIn(turn.text);
        if (art) {
          const r = art.getBoundingClientRect();
          if (r.top <= mid) page = base + (n > 1 && mid > r.top + r.height / 2 ? 2 : 1);
        }
        base += n;
      }
      setReaderPage(Math.max(1, page));
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    return () => el.removeEventListener("scroll", measure);
  }, [scope, bookTurns]);
  useEffect(() => {
    if (scope !== "book" || miniBusy || liveOn || voice.open) return;
    const last = bookTurns[bookTurns.length - 1];
    if (!last || last.pending || pagesIn(last.text) === 0) return; // the last reply was talk, not pages
    if (bookWritten >= 2 && bookWritten < readerPage + 3) void askMini("book", "Proceed", lang, { hidden: true });
  }, [scope, miniBusy, liveOn, voice.open, bookWritten, readerPage]);

  /* THE BOOK'S NARRATOR (founder, 2026-12-13): a book written by text is read aloud when the visitor asks (the three dots or the small
     play at the beginning). With "read new pages by themselves" on, each finished page joins the reading — not while the voice line
     is open (it already reads the pages aloud). The pages that were already there when the Book opened are not read by themselves.
     Leaving the Book stops the narrator. */
  const narrAuto = useBookNarrator((s) => s.prefs.auto);
  /* once the narrator tells the story, the pages that continue it are told too */
  const narrTelling = useBookNarrator((s) => s.status !== "idle");
  const bookPages = useMemo(() => (scope === "book" ? readablePages(items) : []), [scope, items]);
  const bookSeen = useRef(false);
  useEffect(() => {
    if (scope !== "book") {
      bookSeen.current = false;
      useBookNarrator.getState().stop();
      return;
    }
    if (!bookSeen.current) {
      bookSeen.current = true;
      useBookNarrator.getState().markHeard(bookPages.map((p) => p.id));
      return;
    }
    if ((narrAuto || narrTelling) && !voice.open && !liveOn) useBookNarrator.getState().enqueue(bookPages);
    else useBookNarrator.getState().markHeard(bookPages.map((p) => p.id));
  }, [scope, bookPages, narrAuto, narrTelling, voice.open, liveOn]);
  useEffect(() => {
    useBookNarrator.getState().expect(scope === "book" && !!miniBusy);
  }, [scope, miniBusy]);
  /* one voice at a time: the call reads the Book itself */
  useEffect(() => {
    if (voice.open || liveOn) useBookNarrator.getState().stop();
  }, [voice.open, liveOn]);

  /* THE CHAT'S TWO HANDS (founder, 2026-12-13): zoom opens the conversation over the hall in this scope's own form (the Book becomes a
     page); branches opens the board of ways forward from the last topic here (not for the Book or music) */
  const [zoom, setZoom] = useState(false);
  /* the pictures stand beside the conversation only on a wide screen with room to its left; otherwise they follow their paragraph */
  const [wideRail, setWideRail] = useState(false);
  useEffect(() => {
    const look = () => {
      const talk = rootRef.current?.querySelector<HTMLElement>(".mq-talk");
      const stacked = rootRef.current?.dataset.layout === "stack";
      const tw = talk?.getBoundingClientRect();
      /* docked: room to the chat's left; wide open: room on both sides of the centred 820px column */
      setWideRail(window.innerWidth >= 1024 && !!tw && !stacked && (zoom ? (tw.width - 820) / 2 >= 230 : tw.left >= 210));
    };
    look();
    window.addEventListener("resize", look);
    const id = window.setTimeout(look, 400);
    return () => {
      window.removeEventListener("resize", look);
      window.clearTimeout(id);
    };
  }, [zoom, scope]);
  /* the Book, read like a book: while scrolling down every button rests out of sight */
  const [reading, setReading] = useState(false);
  /* the branches open inside the reply they grow from (founder): one reply at a time; a chosen question goes straight to the Mirror */
  const [branchFor, setBranchFor] = useState<string | null>(null);
  /* THE BRANCHES ARE FOR MEMBERS (founder, 2026-12-14): the button shows a small lock for guests and free accounts; a touch opens
     the sign-in room or the plans. The doors are asked again whenever the visitor changes (sign-in, sign-out, a purchase). */
  const meKey = useMirror((s) => (s.meStatus === "ready" ? `${s.me?.email ?? "guest"}|${s.wallet?.planTier ?? ""}` : null));
  const meAdmin = useMirror((s) => !!s.me?.admin);
  const branchesDoor = useOrbDoors((s) => s.branches);
  useEffect(() => {
    if (meKey) void useOrbDoors.getState().load(true);
  }, [meKey]);
  const branchesLocked = meKey !== null && !meAdmin && (meKey.startsWith("guest|") || isGuest() || branchesDoor === false);
  const branchable = scope !== "book" && scope !== "aether";
  /* THE NEXT STEP (founder, 2026-12-14): once a visitor who was sent to sign in is in — or comes back from the plans — and no room
     is open over the hall, the house takes them where they were going: the scope opens, the branches open on the latest answer,
     or the plans / top-ups follow when their plan does not reach it yet. */
  const authOpen = useMirror((s) => s.authOpen);
  const profileOpen = useMirror((s) => s.profilePageOpen);
  const lastAnswerId = useMemo(() => [...items].reverse().find((x) => x.role === "mirror" && !x.pending)?.id ?? null, [items]);
  const lastAnswerRef = useRef<string | null>(null);
  useEffect(() => {
    lastAnswerRef.current = lastAnswerId;
  }, [lastAnswerId]);
  useEffect(() => {
    if (!meKey || meKey.startsWith("guest|") || authOpen || profileOpen) return;
    void resumeNextStep({
      openScope: (k) => {
        if (isMiniMirrorKey(k)) choose(k);
      },
      openBranches: () => {
        if (lastAnswerRef.current) setBranchFor(lastAnswerRef.current);
        else void import("sonner").then(({ toast }) => toast(t("Branches are open — touch Branches under any answer.")));
      },
    });
  }, [meKey, authOpen, profileOpen, choose, t]);
  useEffect(() => {
    setBranchFor(null);
  }, [scope]);
  /* THE CONVERSATION FOLLOWS THE BRANCHES (founder, 2026-12-13): a question picked from a branch is asked, and its answer opens
     the next branches by itself — the learning tree keeps growing, one step at a time, until the visitor closes it */
  const askFromBranch = useCallback(
    (q: string) => {
      setBranchFor(null);
      const here = scopeRef.current;
      treeFor.current = here;
      treeSince.current = Date.now() - 1000;
      treeNext.current = here !== "book" && here !== "aether";
      askFromCable(q);
    },
    [askFromCable]
  );
  const closeBranches = useCallback(() => {
    treeNext.current = false;
    setBranchFor(null);
  }, []);

  /* THE MIRROR ACTS (founder, 2026-12-13): src/lib/orb/mirror-actions.ts reads the request; here the hall carries it out.
     A song → the Aether composes it · a book → the Book Mirror begins it · a tree → the answer grows its branches by itself ·
     a named Mirror → the Orb turns there (and asks what followed). Each Mirror then answers in its own voice. */
  actRef.current = (text: string): boolean => {
    if (liveOnRef.current) return false;
    const action = readAction(text);
    if (!action) return false;
    const lang = useMirror.getState().language;
    const here = scopeRef.current;
    if (action.kind === "tree") {
      const canGrow = here !== "book" && here !== "aether";
      const k = canGrow ? here : null;
      if (k ? useMiniMirrors.getState().busy[k] : useMirror.getState().sessions.interplanetary.status === "loading") return false;
      treeFor.current = k;
      treeSince.current = Date.now() - 1000;
      treeNext.current = true;
      if (!canGrow) choose(null);
      if (k) void useMiniMirrors.getState().ask(k, action.prompt, lang);
      else void askMirror(action.prompt);
      return true;
    }
    const target = actionScope(action) as MiniMirrorKey | null;
    if (!target) return false;
    /* ArtX keeps its own (founder, 2026-12-21): a picture about a song — a cover, a scene of singers — is ArtX's work; music asked
       inside ArtX goes to the Aether only when the Aether is named */
    if (here === "artx" && action.kind === "music") return false;
    /* a NEW book asked for inside the Book, after a book was already written there: the old one is kept, a fresh page begins */
    if (target === here && !(action.kind === "book" && useMiniMirrors.getState().threads.book?.some((x) => x.role === "mirror" && !x.pending))) return false;
    /* Interplanetary has no chat of its own: an ask for it opens the Codex, where each civilisation answers on its own bridge */
    if (target === "interplanetary") {
      if (here !== "interplanetary") choose("interplanetary");
      return true;
    }
    if (useMiniMirrors.getState().busy[target]) return false;
    if (target === "book") keepAndClear("book");
    if (target !== here) choose(target);
    const words = action.prompt;
    if (!words) return true;
    void useMiniMirrors.getState().ask(target, words, lang, { composing: target === "aether" });
    if (target === "aether") {
      const ts = useScopeTune.getState();
      if (!ts.loaded) ts.hydrate();
      void useAetherSongs.getState().compose(words, useScopeTune.getState().tunes.aether, lang);
    }
    return true;
  };
  /* the answer to a tree request opens its branches as soon as it is complete */
  useEffect(() => {
    if (!treeNext.current) return;
    const last = items.at(-1);
    /* only a reply that arrived after the request (never an older one already on screen) */
    if (!last || !(last.at >= treeSince.current) || last.role !== "mirror" || last.pending || last.song || last.text.length < 2) return;
    treeNext.current = false;
    if (mayGrowBranches()) setBranchFor(last.id);
  }, [items]);
  useEffect(() => {
    if (scope !== treeFor.current) treeNext.current = false; // the visitor turned elsewhere: the tree waits no longer
  }, [scope]);

  /* THE BOOK'S PLACES — bring a kept page into view; tell which page is at the top of the reader's view now */
  const scrollToTurn = useCallback((id: string) => {
    const el = scrollRef.current;
    const a = el?.querySelector<HTMLElement>(`[data-turn="${CSS.escape(id)}"]`);
    if (!el || !a) return false;
    el.scrollTo({ top: Math.max(0, a.offsetTop - 8), behavior: "smooth" });
    return true;
  }, []);
  const topTurn = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return null;
    const turns = el.querySelectorAll<HTMLElement>('.mq-turn[data-role="mirror"]');
    for (const a of turns) if (a.offsetTop + a.offsetHeight > el.scrollTop + 12) return a.dataset.turn ?? null;
    return null;
  }, []);

  /* THE ORB TURNS (founder): a sideways swipe brings new suggestions inside the scope we are in, different from those shown */
  const turnOrb = useCallback(() => {
    if (cableKinds.length === 0) return;
    let question = "";
    let answer = "";
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.pending) continue;
      if (it.role === "mirror" && !answer && !question) answer = it.text;
      else if (it.role === "you" && !question) {
        question = it.text;
        break;
      }
    }
    void useOrbCables.getState().turn({ question, answer, scope, language: lang });
  }, [cableKinds.length, items, scope, lang]);

  /* YOUR CONVERSATIONS (founder): each conversation — the central Mirror's and each scope's — is kept by itself after every
     finished reply: in the visitor's account when signed in, on this device otherwise. One id per open conversation.
     The ids survive a reload (founder, 2026-12-19), so a conversation continued after a return updates itself in the history
     instead of appearing twice. */
  const chatIds = useRef<Record<string, string | null>>(typeof window === "undefined" ? {} : readPlace().chatIds);
  const convGen = useRef(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const shelfKey = scope ?? "mirror";
  useEffect(() => {
    if (loading) return;
    const turns = items
      .filter((x) => !x.pending && !x.song && x.text.trim().length > 0 && x.at !== Infinity)
      .map((x) => ({ role: x.role, text: x.text, at: Number.isFinite(x.at) ? x.at : Date.now() }));
    if (!turns.some((x) => x.role === "mirror") || !turns.some((x) => x.role === "you")) return;
    const key = shelfKey;
    const title = turns.find((x) => x.role === "you")?.text.slice(0, 80) ?? "";
    const gen = convGen.current;
    const save = () => {
      pendingSave.current = null;
      if (convGen.current !== gen) return; // a new page began (a new book): the old one was already kept by keepAndClear
      void saveShelf("chats", { id: chatIds.current[key] ?? null, scope: key, title, payload: turns }).then((saved) => {
        /* a save that lands after a new conversation began belongs to the old one, never to the new */
        if (saved && convGen.current === gen) {
          chatIds.current[key] = saved;
          writePlace({ chatIds: { [key]: saved } });
        }
      });
    };
    pendingSave.current = save;
    const id = window.setTimeout(save, 1500);
    return () => window.clearTimeout(id);
  }, [items, loading, shelfKey]);
  /* THE SAME PLACE ON RETURN: the open Mirror and the reading position are kept as they change; on arrival the thread
     scrolls back to where it was (once per Mirror) */
  useEffect(() => {
    writePlace({ scope });
  }, [scope]);
  const placeRestored = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;
    const keep = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        writePlace({ scroll: { [shelfKey]: el.scrollTop } });
      });
    };
    el.addEventListener("scroll", keep, { passive: true });
    return () => {
      el.removeEventListener("scroll", keep);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [shelfKey]);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || placeRestored.current[shelfKey] || items.length === 0) return;
    placeRestored.current[shelfKey] = true;
    const top = readPlace().scroll[shelfKey];
    if (typeof top === "number" && top > 0) window.requestAnimationFrame(() => el.scrollTo({ top }));
  }, [items.length, shelfKey]);
  /* a conversation still waiting to be kept is kept at once before a new one begins (a new chat, a new language) */
  const pendingSave = useRef<(() => void) | null>(null);
  /* A NEW CHAT LEAVES NO TRACE (founder, 2026-12-17): the last conversation's pictures, cables, open branches, spoken turns,
     lightbox and scroll position all go with it — the new one starts on a clean page */
  const clearLive = live.clearTurns;
  const wipeTraces = useCallback(() => {
    useIllustrations.getState().reset();
    useLightbox.getState().close();
    useOrbCables.getState().clear();
    clearLive();
    setBranchFor(null);
    setThreadAway(false);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [clearLive]);
  const newConversation = useCallback(() => {
    pendingSave.current?.();
    convGen.current += 1;
    chatIds.current[shelfKey] = null;
    writePlace({ chatIds: { [shelfKey]: null }, scroll: { [shelfKey]: 0 } });
    const hadWords = (scope ? (useMiniMirrors.getState().threads[scope] ?? []).length : useMirror.getState().sessions.interplanetary.messages.length) > 0;
    if (scope) useMiniMirrors.getState().clear(scope);
    else useMirror.getState().newChat("interplanetary");
    wipeTraces();
    setHistoryOpen(false);
    /* the page is truly blank: no words left waiting in the stone either, and the visitor sees that the old one was kept */
    useMirror.getState().setDraft("");
    writeDraft("");
    if (hadWords) void import("sonner").then(({ toast }) => toast(t("New conversation — the last one is saved in your history.")));
  }, [scope, shelfKey, wipeTraces, t]);
  /* A NEW BOOK, A NEW PAGE (founder, 2026-12-17): asking for a new book, or coming to the Book to make one, keeps the book
     written so far in the history (saved at once, under its own id) and opens a clean page — a new book never continues the
     old one's thread. Reopening the old book is one touch in the history. */
  const keepAndClear = useCallback((k: MiniMirrorKey) => {
    const thread = useMiniMirrors.getState().threads[k] ?? [];
    const turns = thread
      .filter((x) => !x.pending && !x.hidden && x.text.trim().length > 0 && x.at !== Infinity)
      .map((x) => ({ role: x.role, text: x.text, at: Number.isFinite(x.at) ? x.at : Date.now() }));
    if (turns.length === 0) return false;
    if (turns.some((x) => x.role === "mirror") && turns.some((x) => x.role === "you")) {
      const title = turns.find((x) => x.role === "you")?.text.slice(0, 80) ?? "";
      void saveShelf("chats", { id: chatIds.current[k] ?? null, scope: k, title, payload: turns });
    }
    convGen.current += 1;
    chatIds.current[k] = null;
    writePlace({ chatIds: { [k]: null }, scroll: { [k]: 0 } });
    useMiniMirrors.getState().clear(k);
    wipeTraces();
    return true;
  }, [wipeTraces]);
  /* the Book entered by its orb, a door or a cable: a fresh page, the last book kept */
  const enter = useCallback(
    (k: MiniMirrorKey | null) => {
      if (k === "book" && scopeRef.current !== "book") keepAndClear("book");
      choose(k);
    },
    [choose, keepAndClear]
  );
  useEffect(() => {
    enterRef.current = enter;
  }, [enter]);
  /* A NEW LANGUAGE, A NEW PAGE (founder, 2026-12-13): the conversation so far is already kept in the history; the hall opens a
     fresh one in the new language, and suggestions written in the old language are cleared (the house's own words follow at once) */
  const langSeen = useRef(lang);
  useEffect(() => {
    if (langSeen.current === lang) return;
    langSeen.current = lang;
    useOrbCables.getState().clear();
    newConversation();
  }, [lang, newConversation]);
  /* only "this is the hall": the chat keeps its own history button, so the tray does not repeat it */
  const chromeValue = useMemo(() => ({ surface: "interplanetary" }), []);
  const pickConversation = useCallback(
    async (id: string) => {
      const item = await getShelf<{ role: "you" | "mirror"; text: string; at: number }[]>("chats", id);
      if (!item || !Array.isArray(item.payload)) return;
      pendingSave.current?.(); // the conversation on screen is kept before another is opened
      convGen.current += 1;
      wipeTraces(); // nothing of the conversation on screen stays over the one being opened
      const turns = item.payload;
      const k = item.scope !== "mirror" && isMiniMirrorKey(item.scope) ? item.scope : null;
      if (k) {
        useMiniMirrors.setState((st) => ({
          threads: { ...st.threads, [k]: turns.map((x, i) => ({ id: `h${i}-${x.at}`, role: x.role, text: x.text, at: x.at || i })) },
        }));
      } else {
        /* the central Mirror's thread: each answer with the question that called it */
        const messages: ChatMessage[] = [];
        let pendingQ = "";
        for (const [i, x] of turns.entries()) {
          if (x.role === "you") pendingQ = x.text;
          else {
            messages.push({ id: `h${i}-${x.at}`, query: pendingQ, text: x.text, classification: "reflection", createdAt: new Date(x.at || Date.now()).toISOString() } as ChatMessage);
            pendingQ = "";
          }
        }
        useMirror.setState((st) => ({ sessions: { ...st.sessions, interplanetary: { ...st.sessions.interplanetary, messages, status: "idle" } } }));
      }
      chatIds.current[k ?? "mirror"] = item.id;
      writePlace({ chatIds: { [k ?? "mirror"]: item.id }, scroll: { [k ?? "mirror"]: 0 } });
      setScope(k);
      setHistoryOpen(false);
    },
    [wipeTraces]
  );

  /* THE LIBRARY'S DOOR (founder, 2026-12-13): "Continue this conversation" in the profile opens it here */
  useEffect(() => {
    const onOpen = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (typeof id === "string" && id) void pickConversation(id);
    };
    window.addEventListener("rm-open-chat", onOpen);
    return () => window.removeEventListener("rm-open-chat", onOpen);
  }, [pickConversation]);

  /* A BOOK FROM THE LIBRARY opens straight into the Book's own pages, full screen (founder, 2026-12-13):
     a book written in the Book Mirror returns as itself; a kept volume returns page by page */
  useEffect(() => {
    const onBook = (e: Event) => {
      const d = (e as CustomEvent<{ id: string } | { title: string; pages: string[] }>).detail;
      if (!d) return;
      if ("id" in d) {
        void pickConversation(d.id).then(() => setZoom(true));
        return;
      }
      const now = Date.now();
      useMiniMirrors.setState((st) => ({
        threads: {
          ...st.threads,
          book: [{ id: `vol-${now}`, role: "you" as const, text: d.title, at: now }, ...d.pages.map((text, i) => ({ id: `vol-${now}-${i}`, role: "mirror" as const, text, at: now + 1 + i }))],
        },
      }));
      chatIds.current.book = null;
      setScope("book");
      setZoom(true);
    };
    window.addEventListener("rm-open-book", onBook);
    return () => window.removeEventListener("rm-open-book", onBook);
  }, [pickConversation]);

  /* the walk deepens with each finished exchange — only its lengths are counted, on this device */
  const counted = useRef<string | null>(null);
  const countedScope = useRef<MiniMirrorKey | null | undefined>(undefined);
  useEffect(() => {
    const last = items[items.length - 1];
    /* what is already on screen when the chamber opens (or a scope is turned to) is never counted again */
    if (countedScope.current !== scope) {
      countedScope.current = scope;
      counted.current = last?.id ?? "";
      return;
    }
    if (loading) return;
    if (!last || last.role !== "mirror" || last.pending || last.song || last.text.length < 2 || last.id === counted.current) return;
    counted.current = last.id;
    let qLen = 0;
    for (let i = items.length - 2; i >= 0; i--) if (items[i].role === "you") {
      qLen = items[i].text.length;
      break;
    }
    useEvolution.getState().record(qLen, last.text.length, scope);
  }, [items, loading, scope]);

  /* ILLUSTRATED ANSWERS (founder, 2026-12-17): once a reply has finished streaming, and only where its Mirror uses pictures
     and the visitor turned them on, the pictures are asked for in the background — the words never wait for them */
  const illuOn = useIllustrations((st) => (st.prefs[scope ?? "mirror"]?.on ?? false));
  useEffect(() => {
    useIllustrations.getState().hydrate();
  }, []);
  useEffect(() => {
    if (!illuOn || !illustratable(scope) || loading || liveOn || miniBusy) return;
    const last = items[items.length - 1];
    if (!last || last.role !== "mirror" || last.pending || last.song || last.text.length < 380) return;
    if (last.text === failedWords || isGuest()) return;
    void useIllustrations.getState().request(last.id, last.text, scope);
  }, [items, loading, liveOn, miniBusy, illuOn, scope, t]);

  /* a finished reply asks once for its cables (only when cables may show) */
  useEffect(() => {
    if (cableKinds.length === 0 || loading || liveOn) return;
    const last = items[items.length - 1];
    if (!last || last.role !== "mirror" || last.pending || last.text.length < 40) return;
    if (last.text === failedWords) return;
    let question = "";
    for (let i = items.length - 2; i >= 0; i--) {
      if (items[i].role === "you") {
        question = items[i].text;
        break;
      }
    }
    void useOrbCables.getState().pull({ replyId: last.id.slice(0, 64), question, answer: last.text, scope, language: lang });
  }, [items, loading, liveOn, cableKinds.length, scope, lang, t]);

  /* THE READER'S CAMERA (founder): like the best chat rooms — when a new question is asked, the thread glides so that question
     stands at the top, and the answer grows beneath it in view. The view never chases the end of a long reply; a spacer below
     the last turn makes room so the question can reach the top even when the thread is short. */
  const anchorId = useMemo(() => {
    for (let i = items.length - 1; i >= 0; i--) if (items[i].role === "you") return items[i].id;
    return null;
  }, [items]);
  const spacerRef = useRef<HTMLDivElement>(null);
  const [spacer, setSpacer] = useState(0);
  const lastAnchor = useRef<string | null>(null);
  const lastText = items.at(-1)?.text ?? "";
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const end = spacerRef.current;
    if (!el || !end) return;
    const a = anchorId ? el.querySelector<HTMLElement>(`[data-turn="${CSS.escape(anchorId)}"]`) : null;
    if (!a) {
      setSpacer((v) => (v === 0 ? v : 0));
      lastAnchor.current = null;
      return;
    }
    const after = end.offsetTop - a.offsetTop;
    const need = Math.max(0, Math.round(el.clientHeight - after - 16));
    setSpacer((v) => (Math.abs(v - need) <= 1 ? v : need));
    if (anchorId !== lastAnchor.current) {
      lastAnchor.current = anchorId;
      /* a long question on a small chat: the view goes just far enough to show the scene that waits beneath it */
      const scene = el.querySelector<HTMLElement>(".mq-turn:has(.cs-wait)");
      const top = Math.max(0, a.offsetTop - 8, scene ? scene.offsetTop + scene.offsetHeight - el.clientHeight + 2 : 0);
      requestAnimationFrame(() => el.scrollTo({ top, behavior: "smooth" }));
    }
  }, [anchorId, items.length, lastText]);

  /* THE VOICE'S SMALL PLACE (founder, 2026-12-30): beside the profile in the header, clear of the suggestions; with the chat opened
     wide it stands with the chat's own buttons, top right */
  const voiceBar = <VoiceBar line={voice.open ? { name: mini ? t(mini.name) : t("The Mirror"), paused: voice.paused, setPause: voice.setPause, end: sleep } : null} />;

  return (
    <div
      ref={rootRef}
      className="rc-room mq dark rc-hall"
      data-testid="reflect-chamber"
      role="region"
      aria-label={t("The Living Mirror")}
      data-awake={awake ? "true" : "false"}
      data-scope={scope ?? undefined}
      data-zoom={zoom || undefined}
      data-illu-wide={(zoom && wideRail && illuOn && illustratable(scope)) || undefined}
      data-reading={reading && zoom && scope === "book" ? "true" : undefined}
      data-tone={dark ? "dark" : "light"}
      style={{ ...hallVars, ...(mini ? { "--mm-a": mini.accent, "--mm-g": mini.glow, "--mm-hue": `${mini.hueTurn}deg` } : {}) } as CSSProperties}
    >
      {/* the chosen scope's own light washes the chamber */}
      <div className="mm-wash" aria-hidden="true" />
      {/* THE CRYSTAL HALL — one of three pictures for the screen's shape; the Orb floats above its platform (hall-geometry) */}
      <HallPicture dark={dark} />

      <header className="rc-head">
        {MOSAIC_HIDDEN ? (
          /* the central Mirror is home (the mosaic is hidden): this corner opens the visitor's own profile and sign-in instead */
          <button type="button" className="cw-hand" onClick={() => useMirror.getState().openProfilePage()} aria-label={t("Profile")} title={t("Profile")} data-testid="rc-profile">
            <UserRound className="ch-ico" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="cw-hand" onClick={onBack} aria-label={t("Back to the mirror's fragments")} data-testid="rc-back">
            <ArrowLeft className="ch-ico" aria-hidden="true" />
          </button>
        )}
        {!zoom && voiceBar}
        <div className="rc-title">
          {/* the house's mark: one touch returns to the central Mirror from any scope */}
          <button type="button" className="rc-logo" onClick={() => choose(null)} aria-label={t("Return to the central Mirror")} title={t("Return to the central Mirror")} data-testid="mm-home" data-away={mini ? "true" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-128.webp" alt="" aria-hidden="true" draggable={false} />
          </button>
          {/* the names stay for screen readers; the hall shows only the mark (founder) */}
          <h1 className="sr-only">{mini ? t(mini.name) : t("The Living Mirror")}</h1>
        </div>
        {/* THE TRAY KNOWS IT IS IN THE HALL (founder, 2026-12-13): without this, language, music, the darker hall and the cables
            all hid — the provider that named the surface had been lost */}
        <ChromeContext.Provider value={chromeValue}>
          <div className="cw-config"><div className="cw-hands">{controls}</div></div>
        </ChromeContext.Provider>
      </header>

      <main className="mq-body">
        <section ref={stageRef} className="mq-stage" aria-label={t("The Mirror")}>
          <OrbScopes current={scope} onChoose={enter} awake={awake} onTap={() => enter(null)} onSwipe={turnOrb}>
            <div ref={sphereRef} className="mq-sphere">
              <LivingMirrorSphere read={readSphere} className="rc-sphere" dark={dark} color={planetColor(scope)} />
            </div>
          </OrbScopes>
          {/* THE CALL HAS ITS OWN BUTTON (founder, 2026-12-20: "the Mirror is the default when we click the orb… make the buttons of
              call and end below where the word Mirror is"): the Orb opens the central Mirror; the call is started and ended here, under
              the Mirror's name. Its light still tells the line: green listening, gold speaking, orange on hold, red trouble. */}
          <div className="rc-call" data-on={live.held ? "hold" : awake ? "true" : busy ? "pending" : "false"} data-err={(live.error && !voice.open) || voice.error ? "true" : undefined}>
            {awake || busy ? (
              <button type="button" className="rc-call__btn rc-call__btn--end" onClick={sleep} data-testid="rc-sleep" aria-label={t("Veil the line")}>
                <span className="rc-call__dot" aria-hidden="true" />
                {awake ? <AudioLines className="rc-call__ico rc-call__ico--live" aria-hidden="true" /> : <PhoneOff className="rc-call__ico" aria-hidden="true" />}
                <span>{live.held ? t("On hold") : busy && !awake ? t("Connecting…") : t("Veil")}</span>
              </button>
            ) : (
              <button type="button" className="rc-call__btn" onClick={() => void entangle()} data-testid="rc-entangle" aria-label={mini ? t("Entangle with {name}", { name: t(mini.name) }) : t("Entangle with the Mirror")}>
                <Phone className="rc-call__ico" aria-hidden="true" />
                <span>{t("Entangle")}</span>
              </button>
            )}
          </div>
          {/* WHY THE LINE DID NOT OPEN, IN WORDS (founder, 2026-12-20: "Entangle is not working") — never a silent button */}
          {!liveOn && !busy && (voice.error || live.error) ? (
            <p className="rc-call__why" role="alert" data-testid="rc-call-why" data-calm={awake || undefined}>{t(voice.error || live.error || "")}</p>
          ) : null}
          {/* the line's state, for screen readers (and its colour on the call button above) */}
          <p className="mq-state sr-only" role="status" data-testid="rc-voice-state" data-line={liveOn ? "live" : voice.line} data-on={live.held ? "hold" : awake ? "true" : busy ? "pending" : "false"} data-err={(live.error && !voice.open) || voice.error ? "true" : undefined} title={status}>
            {status}
          </p>
          {(liveOn || voice.open) && <p className="mq-note sr-only" data-testid="rc-voice-notice">{t("Your microphone is on only while the line is open. Press Veil to close it.")}</p>}
          {live.error && !voice.open && <p className="rc-error sr-only" role="alert">{t(live.error)}</p>}
          {/* the line's troubles are told by its light (red) and to screen readers — no red words over the hall */}
          {voice.error && <p className="rc-error sr-only" role="alert">{t(voice.error)}</p>}
          {/* the suggestions: their own row under the header where the ring fills the width (phones, a phone on its side), the
              cables beside the ring where the screen is wide (founder, 2026-12-20 — the ring brief) */}
          {/* THE CABLES SWITCH DECIDES (founder, 2026-12-20: "the cables button must work properly"): Cables on — the suggestions
              row stands under the header; Cables off — no suggestions at all */}
          {rowMode && cablesOn && (
            <SuggestionRow
              accent={mini ? planetColor(mini.key) ?? mini.accent : "#d9c6ff"}
              allowed={cableKinds}
              onAsk={askFromCable}
              onOpenScope={openScopeFromCable}
              idle={items.length === 0 ? introChips : idleChips}
            />
          )}
          {!rowMode && (cableKinds.length > 0 || (items.length === 0 && !liveOn && !voice.open)) && (
            <OrbCables
              stageRef={stageRef}
              sphereRef={sphereRef}
              accent={mini?.accent ?? "#d9c6ff"}
              allowed={cableKinds}
              onAsk={askFromCable}
              onOpenScope={openScopeFromCable}
              idle={items.length === 0 ? introChips : idleChips}
            />
          )}
        </section>

        <section className="mq-talk" aria-label={t("The conversation")}>
          {musical && playerOpen && <Player />}
          <HallHistory open={historyOpen} onClose={() => setHistoryOpen(false)} onPick={(id) => void pickConversation(id)} onNew={newConversation} current={chatIds.current[shelfKey] ?? null} />
          <div className="mq-tools">
            {zoom && voiceBar}
            {/* THE JOURNEY'S HANDS (founder, 2026-12-17): the pen and the mini player stand only at the very top of the
                conversation — they fade away as soon as it is scrolled down, and return at the top */}
            <span className="mq-journey" data-away={threadAway || undefined}>
            {!musical && <MiniPlayer accent={mini?.accent ?? "#d9c6ff"} label={mini ? mini.name : "The Mirror"} />}
            {(scope === "book" || scope === "akashic") && (
              <PenInk
                accent={mini?.accent ?? "#e9c98f"}
                busy={miniBusy}
                lang={lang}
                onAsk={(words) => {
                  const k = scopeRef.current;
                  if (k === "book" || k === "akashic") void useMiniMirrors.getState().ask(k, words, useMirror.getState().language, { pen: true });
                }}
              />
            )}
            </span>
            {illustratable(scope) && scope !== "book" && <IllustrateToggle scope={scope} accent={mini?.accent ?? "#d9c6ff"} />}
            {/* HYPERX RESEARCH (founder, 2026-12-23): a long research document, downloaded as a PDF */}
            {/* HYPERX FUSION (founder, 2026-12-30): two to four lenses, one answer. On a phone the chat opens wide, so the lenses have room */}
            {scope === "hyperx" && <FusionTab accent={mini?.accent ?? "#9fd4ff"} onOpen={() => { if (rootRef.current?.dataset.layout === "stack") setZoom(true); }} />}
            {scope === "hyperx" && <ResearchTab accent={mini?.accent ?? "#9fd4ff"} />}
            {musical && (
              <button
                type="button"
                className="mq-tool"
                onClick={() => setPlayerOpen((o) => !o)}
                aria-expanded={playerOpen}
                aria-pressed={playerOpen}
                data-busy={songMaking || undefined}
                aria-label={playerOpen ? t("Close the player") : t("Your playlist")}
                title={playerOpen ? t("Close the player") : t("Your playlist")}
                data-testid="am-player-tab"
              >
                <Music2 aria-hidden="true" />
              </button>
            )}
            <HallHistoryButton onOpen={() => setHistoryOpen(true)} />
            {/* THE BOOK, FULL SCREEN (founder): its menu sits top right, beside a small minimize back to the chamber */}
            {scope === "book" && (
              <BookMenu pages={items} full={zoom} onFull={() => setZoom((z) => !z)} lang={lang} scrollTo={scrollToTurn} topPage={topTurn} place="top" />
            )}
            <button type="button" className="mq-tool" onClick={() => setZoom((z) => !z)} aria-pressed={zoom} aria-label={zoom ? t("Return the conversation to its place") : t("Open the conversation wide")} title={zoom ? t("Return the conversation to its place") : t("Open the conversation wide")} data-testid="rc-zoom">
              {zoom ? (scope === "book" || scope === "akashic" ? <Minimize2 aria-hidden="true" /> : <X aria-hidden="true" />) : <Maximize2 aria-hidden="true" />}
            </button>
          </div>
          <div className="mq-thread-wrap">
            <BookLamp active={zoom && scope === "book"} scroller={scrollRef} onReading={setReading} />
            <div ref={scrollRef} className="mq-thread nice-scroll" data-testid="rc-answer" role="log" aria-live="polite" onScroll={(e) => setThreadAway(e.currentTarget.scrollTop > 24)}>
              {items.length === 0 && mini ? (
                <div className="mq-empty" data-testid="mm-welcome">
                  <h2>{t(mini.name)}</h2>
                  <p>{t(mini.line)}</p>
                  {doorsTrial[mini.key] ? <p className="mm-hint" data-testid="mm-trial">{t(freeTaste && mini.key !== "healx" ? "{n} free tries here, then a membership continues the journey." : "{n} free answers a day here — a membership opens it fully.", { n: doorsTrial[mini.key] })}</p> : null}
                  <div className="mm-starters">
                    {mini.starters.map((q) => (
                      <button key={q} type="button" className="mm-starter" onClick={() => askNow(t(q))} disabled={loading}>
                        {t(q)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : items.length === 0 ? (
                <div className="mq-empty" data-testid="rc-welcome">
                  <h2>{t("Welcome to the chamber.")}</h2>
                  <p>{t("Press Entangle to speak with the Mirror.")}</p>
                  {guestFree && <p data-testid="rc-guest-free">{freeTaste ? t("Or write below: {n} free answers a day, no account needed.", { n: guestFirst }) : t("Or write below — your first answer is free, no account needed.")}</p>}
                </div>
              ) : (
                items.map((it, idx) => (
                  it.song ? (
                    <article key={it.id} className="mq-turn mq-turn--song" data-turn={it.id} data-role="mirror">
                      <SongCard song={it.song} />
                    </article>
                  ) : (
                  <article key={it.id} className="mq-turn" data-turn={it.id} data-role={it.role} data-pending={it.pending ? "true" : undefined}>
                    <span className="mq-who">{it.role === "you" ? t("You") : t("The Mirror")}{it.pen && <span className="mq-pen" title={t("Written with the pen and ink")}> ✒</span>}{it.fusion && <span className="fx-badge" data-testid="fusion-badge">{fusionLabel(it.fusion)}</span>}</span>
                    {branchFor === it.id && (
                      <OrbBranches
                        inline
                        scope={scope}
                        scopeName={mini ? mini.name : "The Living Mirror"}
                        accent={mini?.accent ?? "#c9b8ff"}
                        question={items.slice(0, idx).reverse().find((x) => x.role === "you")?.text ?? ""}
                        answer={it.text}
                        language={lang}
                        onAsk={askFromBranch}
                        onClose={closeBranches}
                      />
                    )}
                    {it.role === "you" ? (
                      <p>{it.text}</p>
                    ) : !it.pending ? (
                      <IllustratedText turnId={it.id} text={it.text} inline={!wideRail} />
                    ) : it.text === "…" ? (
                      <Channeling scene={scope ?? "mirror"} turn={items.length >> 1} />
                    ) : (
                      <StreamText text={it.text} />
                    )}
                    {/* a copy of the visitor's own words, at one touch (founder, 2026-12-21) */}
                    {it.role === "you" && it.text.trim().length > 0 && <CopyMine text={it.text} />}
                    {it.role === "mirror" && !it.pending && it.text.length > 1 && (
                      <TurnActions
                        text={it.text}
                        scope={scope}
                        branches={branchFor === it.id}
                        branchesLocked={branchesLocked}
                        onBranches={
                          branchable
                            ? () => {
                                const opening = branchFor !== it.id;
                                if (opening && !mayGrowBranches()) return;
                                setBranchFor(opening ? it.id : null);
                                /* on a phone the chat is small: the branches open it wide so the board has room */
                                if (opening && rootRef.current?.dataset.layout === "stack") setZoom(true);
                              }
                            : undefined
                        }
                      />
                    )}
                  </article>
                  )
                ))
              )}
              <div ref={spacerRef} className="mq-spacer" aria-hidden="true" style={{ height: spacer, flex: "none" }} />
            </div>
            <ReturnToLatest scrollRef={scrollRef} />
          </div>
          {/* THE BOOK's Proceed button stays (founder, 2026-12-17): the reader may ask for the next pages at any time — only the
              narrator's own "shall I continue?" questions are gone from the pages */}
          {mini?.pages && !loading && !liveOn && (miniThread ?? []).some((x) => x.role === "mirror" && !x.failed && !x.pending) && (
            <button type="button" className="mm-proceed" onClick={() => void askMini(mini.key, t("Proceed"), lang)} data-testid="mm-proceed">
              {t("Proceed")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          )}

          {/* LIVING TIMELINES (Akashic, behind its own switch): walk into the memory the conversation speaks of */}
          {scope === "akashic" && !loading && !liveOn && <MemoryDoor lang={lang} />}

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
                placeholder={liveOn ? t("Speak, or write into the live line…") : mini?.pages ? t("Give the seed of your story…") : mini ? `${t("Ask")} ${t(mini.name)}…` : t("Place your words here…")}
              />
              {(scope === "book" || scope === "akashic" || scope === "aether") && <ScopeTuner scope={scope} />}
              <ChatInputExtras scope="communion" size="2xs" withCall={false} disabled={loading && !liveOn} attachments={attachments} onAttachmentsChange={setAttachments} />
              <button type="submit" className="mq-send" disabled={!canSend} aria-label={t("Reflect")} data-testid="rc-send">
                <Send className="size-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      </main>
      <IllustrationRail threadRef={scrollRef} on={wideRail && illuOn && illustratable(scope)} twoSided={zoom} />
      <IllustrationLightbox />
      {scope === "interplanetary" && <CodexLens lang={lang} onClose={() => choose(null)} />}
      {/* THE HOUSE PLAYER floats over the hall — not in the chat (founder, 2026-12-13) */}
      {!musical && hallPlayerOpen && (
        <div className="hall-dock" data-testid="hall-dock">
          <Player hall={{ onClose: () => useHallPlayer.getState().setOpen(false) }} />
        </div>
      )}
    </div>
  );
}

/** one touch copies the visitor's own message (founder, 2026-12-21) */
function CopyMine({ text }: { text: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="mq-copy-mine"
      onClick={async () => {
        const byHand = () => {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand("copy");
          ta.remove();
          return ok;
        };
        let ok = false;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            ok = true;
          }
        } catch {
          /* the clipboard was refused — the older way below */
        }
        if (!ok) {
          try {
            ok = byHand();
          } catch {
            ok = false;
          }
        }
        if (ok) {
          setDone(true);
          window.setTimeout(() => setDone(false), 1600);
        }
      }}
      aria-label={done ? t("Copied") : t("Copy my message")}
      title={done ? t("Copied") : t("Copy my message")}
      data-testid="copy-mine"
    >
      {done ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
    </button>
  );
}
