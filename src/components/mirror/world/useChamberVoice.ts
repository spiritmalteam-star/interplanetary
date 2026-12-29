"use client";

/* THE CHAMBER'S VOICE LINE — the Bridge and the Veil, made of real parts only.
   Bridge (a visitor's tap): asks the browser for the microphone, listens with the browser's own ear for live transcription, and measures the real
   input level (Web Audio, normalised RMS) — that level, and only that, drives the avatar. Reflecting/speaking follow the real chat status and the
   real playback of the reply's voice (the house voice through /api/tts, analysed as it plays).
   THE SCREEN MAY GO DARK (founder, 2026-12-29): the line stays open — the Mirror goes on speaking and, where the phone lets a page hear with the
   screen off (Android does, iPhone does not), goes on listening. Pause and play stand on the lock screen and at the top of the page. A dark line
   with nobody speaking closes itself after three minutes, so no microphone is forgotten in a pocket.
   Veil / End: every track stops, recognition aborts, the audio context closes — no capture and no transmission while veiled. Nothing starts by itself,
   no raw audio is kept, and a failure falls back to the text stone (never a fake answer). */

import { useCallback, useEffect, useRef, useState } from "react";
import { chosenVoiceFields } from "@/lib/mirror/chosen-voice";
import { encodeWav } from "@/hooks/use-voice-recorder";
import { nextVoicePiece } from "@/lib/mirror/voice-pieces";
import { useBookNarrator } from "@/lib/orb/book-narrator";
import { beforeMic, echoTailMs, micClosed, micOpened, micWishes } from "@/lib/orb/mic-route";
import { claimNow, nowIsPlaying, releaseNow } from "@/lib/orb/now-playing";
import { LEVEL_MS, loudness, silence } from "@/lib/orb/steady-sound";
import { paintWhileHidden } from "@/lib/stream-lane";

const DARK_QUIET_MS = 3 * 60_000;
const DARK_PAUSED_MS = 10 * 60_000;

export type Line = "veiled" | "requesting" | "listening" | "speaking-user" | "muted" | "reflecting" | "speaking" | "error";
type Rec = { start(): void; stop(): void; abort(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null };
type RecCtor = new () => Rec;

const LANG: Record<string, string> = { en: "en-US", sq: "sq-AL", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-PT", ru: "ru-RU", ja: "ja-JP", zh: "zh-CN", ko: "ko-KR", ar: "ar-SA", hi: "hi-IN", tr: "tr-TR" };

export function ownEarAvailable(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return typeof w.SpeechRecognition === "function" || typeof w.webkitSpeechRecognition === "function";
}

/** a phone gives its microphone to one listener at a time: there the browser's ear hears nothing while the line is open */
export function phoneInHand(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** a reply cut into parts the voice can carry (~1700 characters each), at paragraph ends first, then sentence ends */
export function splitForVoice(text: string, max = 1700): string[] {
  const parts: string[] = [];
  let cur = "";
  const add = (piece: string, joiner: string) => {
    const p = piece.trim().slice(0, max);
    if (!p) return;
    if (cur && cur.length + joiner.length + p.length > max) {
      parts.push(cur);
      cur = "";
    }
    cur = cur ? cur + joiner + p : p;
  };
  for (const para of text.split(/\n\s*\n/)) {
    if (para.length <= max) add(para, "\n\n");
    else for (const sentence of para.match(/[^.!?。！？]+[.!?。！？]*/g) ?? [para]) add(sentence, " ");
  }
  if (cur) parts.push(cur);
  return parts.length ? parts : [text.slice(0, max)];
}

export function useChamberVoice(opts: { lang: string; reflecting: boolean; onFinal: (text: string) => void; persona?: () => "mirror" | "healx" | "hyperx" | "akashic" | "book"; name?: string }) {
  const [line, setLine] = useState<Line>("veiled");
  const [level, setLevel] = useState(0);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [earOk, setEarOk] = useState(true);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  /** when anyone last spoke: the visitor or the Mirror */
  const lastVoiceRef = useRef(0);
  const nameRef = useRef(opts.name);
  nameRef.current = opts.name;
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const recRef = useRef<Rec | null>(null);
  const activeRef = useRef(false);
  const personaRef = useRef(opts.persona);
  personaRef.current = opts.persona;
  const mutedRef = useRef(false);
  const speakingRef = useRef(false);
  /* WORDS IN STEP WITH THE VOICE — what is being read now, and how far the voice has come */
  const voicedRef = useRef<{ text: string; el: HTMLAudioElement | null; phase: "waiting" | "playing" | "done" } | null>(null);
  /** the line's one sound: the silence between the words, and the words */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const soundsRef = useRef(new Map<string, Blob>());
  const onFinalRef = useRef(opts.onFinal);
  onFinalRef.current = opts.onFinal;
  const langRef = useRef(opts.lang);
  langRef.current = opts.lang;
  const smooth = useRef(0);
  const tokenRef = useRef(0);
  /* THE HOUSE EAR (founder, 2026-12-19: "we can't communicate with voice at HyperX"): where the browser has no ear of its own,
     or its ear fails (iPhone, Firefox, a refused speech service), the line keeps listening itself — a phrase is caught by its
     real level, ended by a short silence, and written by /api/asr.
     ALWAYS AWAKE (founder, 2026-12-29: "live mirror not working"): many browsers' ears stay silent without a word of error, and the
     orb then listened for ever. The house ear now records every phrase; where the browser's ear also works, it is given a moment to
     bring the words first, and when it brings none the recording is written instead. */
  const earModeRef = useRef<"browser" | "house">("browser");
  const houseRef = useRef<{ node: ScriptProcessorNode; src: MediaStreamAudioSourceNode } | null>(null);
  const hearingRef = useRef(false);
  /** the ear stays closed until then: the last word may still be sounding from a Bluetooth speaker */
  const tailRef = useRef(0);
  /** when the browser's ear last brought anything at all, and when it last finished a phrase */
  const browserHeard = useRef({ any: 0, final: 0 });
  const reflectingRef = useRef(opts.reflecting);
  reflectingRef.current = opts.reflecting;
  const settleRef = useRef<number | null>(null);
  /* a reply read aloud while it is still being written */
  const feedRef = useRef<{ id: string; taken: number; done: boolean; queue: { text: string; url?: Promise<string | null> }[]; playing: boolean; started: boolean } | null>(null);
  /* the level's quiet listeners (the orb writes a CSS variable, never React state) */
  const levelSubs = useRef(new Set<(v: number) => void>());
  const subscribeLevel = useCallback((fn: (v: number) => void) => {
    levelSubs.current.add(fn);
    return () => {
      levelSubs.current.delete(fn);
    };
  }, []);

  const stopLevel = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    smooth.current = 0;
    setLevel(0);
    levelSubs.current.forEach((f) => f(0));
  }, []);

  /* measures the real level of a node, ~25 times a second, only while the page is visible */
  const measure = useCallback(
    (ctx: AudioContext, node: AudioNode) => {
      stopLevel();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      node.connect(an);
      const buf = new Float32Array(an.fftSize);
      timerRef.current = window.setInterval(() => {
        if (document.hidden) return;
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        smooth.current = smooth.current * 0.6 + Math.min(1, rms * 5) * 0.4;
        levelSubs.current.forEach((f) => f(smooth.current));
        setLevel(smooth.current);
      }, 40);
    },
    [stopLevel]
  );

  /* the voice's own loudness, read from the sound itself and shown at the moment it is heard */
  const measureSound = useCallback(
    (el: HTMLAudioElement, blob: Blob | undefined) => {
      stopLevel();
      let levels: Float32Array = new Float32Array(0);
      void blob?.arrayBuffer().then((b) => { levels = loudness(b); }).catch(() => undefined);
      timerRef.current = window.setInterval(() => {
        if (document.hidden) return;
        const l = el.paused ? 0 : levels[Math.floor((el.currentTime * 1000) / LEVEL_MS)] ?? 0;
        smooth.current = smooth.current * 0.6 + l * 0.4;
        levelSubs.current.forEach((f) => f(smooth.current));
        setLevel(smooth.current);
      }, 40);
    },
    [stopLevel]
  );
  /* between the words the element plays silence: a phone would put a silent page to rest */
  const holdSound = useCallback(() => {
    const el = (audioRef.current ??= new Audio());
    el.setAttribute("playsinline", "true");
    el.onended = el.onerror = el.onplaying = null;
    el.loop = true;
    el.src = silence();
    if (!pausedRef.current) void el.play().catch(() => undefined);
  }, []);
  /** plays one piece on the line's own element; `done` once, when it was heard or could not be */
  const playSound = useCallback(
    (url: string, done: () => void, onPlaying?: () => void): HTMLAudioElement => {
      const el = (audioRef.current ??= new Audio());
      const blob = soundsRef.current.get(url);
      soundsRef.current.delete(url);
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        el.onended = el.onerror = el.onplaying = null;
        URL.revokeObjectURL(url);
        lastVoiceRef.current = Date.now();
        tailRef.current = Date.now() + echoTailMs();
        done();
      };
      el.loop = false;
      el.src = url;
      el.onended = end;
      el.onerror = end;
      el.onplaying = () => onPlaying?.();
      measureSound(el, blob);
      if (!pausedRef.current) el.play().catch((e: unknown) => { if ((e as { name?: string })?.name !== "AbortError") end(); });
      return el;
    },
    [measureSound]
  );

  const houseStartRef = useRef<() => void>(() => undefined);
  const stopRecognition = useCallback(() => {
    if (settleRef.current !== null) window.clearTimeout(settleRef.current);
    settleRef.current = null;
    const r = recRef.current;
    recRef.current = null;
    if (r) {
      r.onresult = r.onerror = r.onend = null;
      try { r.abort(); } catch { /* already ended */ }
    }
    setPartial("");
  }, []);

  const startRecognition = useCallback(() => {
    if (earModeRef.current === "house") return; // the house ear listens on its own, gated by the same refs
    if (!activeRef.current || mutedRef.current || pausedRef.current || speakingRef.current || recRef.current) return;
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as RecCtor | undefined;
    if (!Ctor || phoneInHand() || document.hidden) { earModeRef.current = "house"; houseStartRef.current(); return; }
    try {
      const r = new Ctor();
      r.lang = LANG[langRef.current] ?? "en-US";
      r.continuous = true;
      r.interimResults = true;
      let sent = false;
      r.onresult = (e: unknown) => {
        if (sent) return;
        const ev = e as { resultIndex: number; results: { length: number; [i: number]: { isFinal: boolean; 0?: { transcript?: string } } } };
        let interim = "";
        browserHeard.current.any = Date.now();
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const text = res?.[0]?.transcript ?? "";
          if (res.isFinal) { if (text.trim()) { browserHeard.current.final = Date.now(); onFinalRef.current(text.trim()); } }
          else interim += text;
        }
        setPartial(interim);
        /* A PHRASE ENDS IN SILENCE TOO: some ears (iPhone Safari) never mark a phrase final while listening continuously —
           words left standing for a moment are taken as the phrase, and the ear starts fresh */
        if (settleRef.current !== null) window.clearTimeout(settleRef.current);
        settleRef.current = null;
        if (interim.trim()) {
          const said = interim.trim();
          settleRef.current = window.setTimeout(() => {
            settleRef.current = null;
            if (recRef.current !== r || sent) return;
            sent = true;
            setPartial("");
            browserHeard.current.final = Date.now();
            onFinalRef.current(said);
            try { r.abort(); } catch { /* already ended */ }
          }, 1100);
        }
      };
      r.onerror = (e: unknown) => {
        const code = (e as { error?: string })?.error;
        if (code === "no-speech" || code === "aborted") return;
        /* the browser's ear cannot hear here (refused speech service, no capture, no network to its service):
           the house ear takes over on the microphone already open */
        earModeRef.current = "house";
        stopRecognition();
        houseStartRef.current();
      };
      r.onend = () => {
        recRef.current = null;
        setPartial("");
        /* the ear rests between phrases — it wakes again only while the line is open, unmuted and the mirror is not speaking */
        if (activeRef.current && !mutedRef.current && !pausedRef.current && !speakingRef.current) window.setTimeout(startRecognition, 250);
      };
      recRef.current = r;
      r.start();
    } catch {
      recRef.current = null;
      earModeRef.current = "house";
      houseStartRef.current();
    }
  }, [stopRecognition]);

  /* THE HOUSE EAR — 16 kHz mono frames from the open microphone; a phrase starts when the real level rises, ends after
     ~0.75 s of quiet (or 30 s), and is written by /api/asr. It rests while the Mirror speaks, while muted and while a phrase is
     being written (no feedback, no overlap). */
  const startHouseEar = useCallback(() => {
    setEarOk(true);
    const ctx = ctxRef.current;
    const stream = streamRef.current;
    if (houseRef.current || !ctx || !stream || !activeRef.current) return;
    try {
      const src = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(4096, 1, 1);
      const ratio = ctx.sampleRate / 16000;
      let pre: Float32Array[] = [];
      let chunks: Float32Array[] = [];
      let talking = false;
      let quietMs = 0;
      let voicedMs = 0;
      let totalMs = 0;
      let since = 0;
      /* the room's own noise, learned while nobody speaks: a fan is not a voice, and a soft voice is still heard */
      let noise = 0.02;
      const hear = async (frames: Float32Array[], began: number) => {
        if (earModeRef.current === "browser") {
          /* the browser's ear may still bring this phrase: words already on their way get a little longer */
          const brought = () => browserHeard.current.final >= began;
          const until = Date.now() + (browserHeard.current.any >= began ? 2600 : 400);
          hearingRef.current = true;
          while (!brought() && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
          hearingRef.current = false;
          if (brought() || !activeRef.current || speakingRef.current) return;
          /* it heard nothing: from here on this line listens with its own ear */
          earModeRef.current = "house";
          stopRecognition();
        }
        const len = frames.reduce((n, f) => n + f.length, 0);
        const all = new Float32Array(len);
        let o = 0;
        for (const f of frames) { all.set(f, o); o += f.length; }
        hearingRef.current = true;
        setPartial("…");
        /* a long wait is never silent */
        const waking = window.setTimeout(() => setError("One moment, the Mirror is waking to your voice."), 4500);
        try {
          const wav = encodeWav(all, 16000);
          const audio = await new Promise<string>((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(String(fr.result));
            fr.onerror = () => rej(new Error("read"));
            fr.readAsDataURL(wav);
          });
          const r = await fetch("/api/asr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audio, lang: langRef.current.slice(0, 2) }) });
          const data = (await r.json().catch(() => null)) as { text?: string } | null;
          const words = data?.text?.trim();
          if (r.ok && words && activeRef.current) { lastVoiceRef.current = Date.now(); setError(null); onFinalRef.current(words); }
          else if (r.ok) setError("I did not catch that. Say it once more, a little closer.");
          else if (!r.ok) setError("Your voice could not be heard just now — speak once more, or write on the stone.");
        } catch {
          setError("Your voice could not be heard just now — speak once more, or write on the stone.");
        } finally {
          window.clearTimeout(waking);
          setError((e) => (e === "One moment, the Mirror is waking to your voice." ? null : e));
          hearingRef.current = false;
          setPartial("");
        }
      };
      node.onaudioprocess = (e) => {
        if (!activeRef.current || mutedRef.current || pausedRef.current || speakingRef.current || hearingRef.current || reflectingRef.current || Date.now() < tailRef.current) {
          talking = false;
          chunks = [];
          pre = [];
          return;
        }
        const input = e.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        const lvl = Math.min(1, Math.sqrt(sum / input.length) * 5);
        const n = Math.floor(input.length / ratio);
        const out = new Float32Array(n);
        for (let i = 0; i < n; i++) out[i] = input[Math.floor(i * ratio)];
        const ms = (input.length / ctx.sampleRate) * 1000;
        if (!talking) {
          pre.push(out);
          if (pre.length > 3) pre.shift();
          if (lvl <= Math.max(0.05, noise * 2.5)) noise = noise * 0.94 + lvl * 0.06;
          else {
            talking = true;
            since = Date.now();
            chunks = pre;
            pre = [];
            quietMs = 0;
            voicedMs = ms;
            totalMs = ms;
          }
          return;
        }
        chunks.push(out);
        totalMs += ms;
        if (lvl > Math.max(0.035, noise * 1.6)) { quietMs = 0; voicedMs += ms; } else quietMs += ms;
        if (quietMs > 750 || totalMs > 30000) {
          talking = false;
          const take = chunks;
          chunks = [];
          if (voicedMs > 300) void hear(take, since);
        }
      };
      src.connect(node);
      node.connect(ctx.destination); // the node writes nothing out: silence, but the frames keep flowing
      houseRef.current = { node, src };
    } catch {
      setEarOk(false);
      setError("This browser cannot listen here. You can write on the stone instead.");
    }
  }, [stopRecognition]);
  useEffect(() => {
    houseStartRef.current = startHouseEar;
  }, [startHouseEar]);
  const stopHouseEar = useCallback(() => {
    const h = houseRef.current;
    houseRef.current = null;
    if (h) {
      h.node.onaudioprocess = null;
      try { h.src.disconnect(); h.node.disconnect(); } catch { /* already parted */ }
    }
    hearingRef.current = false;
  }, []);

  /* THE VEIL / END — everything is released, idempotently */
  const veil = useCallback(() => {
    tokenRef.current++;
    activeRef.current = false;
    mutedRef.current = false;
    speakingRef.current = false;
    stopRecognition();
    stopHouseEar();
    earModeRef.current = "browser";
    feedRef.current = null;
    stopLevel();
    pausedRef.current = false;
    setPaused(false);
    paintWhileHidden(false);
    releaseNow("mirror");
    const el = audioRef.current;
    if (el) {
      el.onended = el.onerror = el.onplaying = null;
      el.pause();
      if (el.src.startsWith("blob:")) URL.revokeObjectURL(el.src);
      el.removeAttribute("src");
    }
    soundsRef.current.forEach((_, url) => URL.revokeObjectURL(url));
    soundsRef.current.clear();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      micClosed();
    }
    streamRef.current = null;
    const ctx = ctxRef.current;
    ctxRef.current = null;
    if (ctx && ctx.state !== "closed") void ctx.close().catch(() => undefined);
    setLine("veiled");
  }, [stopLevel, stopRecognition, stopHouseEar]);

  /* PAUSE AND PLAY — the lock screen, the notification and the top of the page. Paused, nothing is said and nothing is heard. */
  const setPause = useCallback((on: boolean) => {
    if (!activeRef.current || pausedRef.current === on) return;
    pausedRef.current = on;
    setPaused(on);
    lastVoiceRef.current = Date.now();
    streamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = !on && !mutedRef.current; });
    nowIsPlaying("mirror", !on);
    if (on) {
      audioRef.current?.pause();
      stopRecognition();
    } else {
      void ctxRef.current?.resume().catch(() => undefined);
      void audioRef.current?.play().catch(() => undefined);
      startRecognition();
    }
  }, [startRecognition, stopRecognition]);

  /* THE BRIDGE — only on the visitor's own tap */
  const bridge = useCallback(async () => {
    if (activeRef.current || line === "requesting") return;
    setError(null);
    setEarOk(true);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open a microphone. You can write on the stone instead.");
      setLine("error");
      return;
    }
    const token = ++tokenRef.current;
    setLine("requesting");
    beforeMic();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: micWishes() });
      /* the visitor may have veiled while the permission prompt stood: release at once */
      if (tokenRef.current !== token) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      micOpened();
      activeRef.current = true;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      measure(ctx, ctx.createMediaStreamSource(stream));
      void ctx.resume().catch(() => undefined);
      lastVoiceRef.current = Date.now();
      paintWhileHidden(true);
      holdSound();
      claimNow("mirror", {
        title: nameRef.current ?? "The Mirror",
        artist: "ReflectMe",
        actions: { play: () => setPause(false), pause: () => setPause(true), stop: veil },
      });
      setLine("listening");
      houseStartRef.current();
      startRecognition();
    } catch (e) {
      if (tokenRef.current !== token) return;
      const name = (e as { name?: string })?.name;
      setError(name === "NotAllowedError" ? "Microphone permission was denied. You can write on the stone instead." : name === "NotFoundError" ? "No microphone was found. You can write on the stone instead." : "The microphone could not be opened. You can write on the stone instead.");
      setLine("error");
    }
  }, [line, measure, startRecognition, holdSound, setPause, veil]);

  /* MUTE — capture and recognition stop, not just the animation */
  const toggleMute = useCallback(() => {
    if (!activeRef.current) return;
    mutedRef.current = !mutedRef.current;
    streamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = !mutedRef.current && !pausedRef.current; });
    if (mutedRef.current) { stopRecognition(); setLevel(0); setLine("muted"); }
    else { setLine("listening"); startRecognition(); }
  }, [startRecognition, stopRecognition]);

  /* one part of a reply, made into the house voice (the persona decides whose voice) */
  const fetchVoice = useCallback(async (part: string): Promise<string> => {
    const persona = personaRef.current?.();
    const body =
      persona === "healx"
        /* HealX always speaks as her own kind woman's voice, whatever voice is chosen elsewhere (founder, 2026-12-19) */
        ? { text: part, voice: "sage", engine: "google", persona: "healx", pace: 0.88 }
        : persona === "hyperx"
          /* HyperX: Google reads the Z.ai analysis in the researcher's clear voice (founder, 2026-12-19) */
          ? { text: part, voice: "sage", engine: "google", persona: "hyperx", pace: 0.97 }
          : persona === "akashic"
            /* the Akashic Guardian: an old, wise man's voice, slow (founder, 2026-12-20) */
            ? { text: part, voice: "sage", engine: "google", persona: "akashic", pace: 0.84 }
            : persona === "book"
              /* the Book is told by its own narrator, also in a call (founder, 2026-12-29) */
              ? { text: part, voice: useBookNarrator.getState().prefs.voice, chosen: true, engine: "google", pace: useBookNarrator.getState().prefs.pace, story: true }
              : { text: part, voice: "sage", engine: "google", persona: "mirror", pace: 0.92, ...chosenVoiceFields() };
    const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, piece: true, lang: langRef.current }) });
    if (!res.ok) throw new Error("quiet");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    soundsRef.current.set(url, blob);
    return url;
  }, []);

  /* THE MIRROR'S VOICE — the house voice reads a reply; its real output level drives the avatar; the ear rests meanwhile (no feedback) */
  const speak = useCallback(
    async (text: string) => {
      if (!activeRef.current || !text.trim()) return;
      voicedRef.current = { text, el: null, phase: "waiting" };
      /* A LONG ANSWER IS READ WHOLE (founder, 2026-12-19: HyperX's nine movements): the reply is read in parts of at most ~1700
         characters, cut at paragraph or sentence ends; the next part is fetched while the current one plays */
      const parts = splitForVoice(text);
      const fetchPart = fetchVoice;
      feedRef.current = null;
      const finish = () => {
        if (voicedRef.current?.text === text) voicedRef.current.phase = "done";
        speakingRef.current = false;
        if (!activeRef.current) return;
        const c = ctxRef.current;
        const s = streamRef.current;
        if (c && s) measure(c, c.createMediaStreamSource(s));
        setLine(mutedRef.current ? "muted" : "listening");
        startRecognition();
      };
      const play = async (i: number, url: string): Promise<void> => {
        if (!activeRef.current || voicedRef.current?.text !== text) {
          URL.revokeObjectURL(url);
          return;
        }
        speakingRef.current = true;
        stopRecognition();
        /* the next part is made while this one is heard */
        const next = i + 1 < parts.length ? fetchPart(parts[i + 1]).catch(() => null) : null;
        const el = playSound(
          url,
          () => {
            holdSound();
            if (next && activeRef.current && voicedRef.current?.text === text) {
              void next.then((u) => (u ? play(i + 1, u) : finish()));
              return;
            }
            finish();
          },
          () => {
            if (voicedRef.current?.text === text) voicedRef.current.phase = "playing";
          }
        );
        voicedRef.current.el = el;
        setLine("speaking");
      };
      try {
        const url = await fetchPart(parts[0]);
        if (!activeRef.current) throw new Error("quiet");
        await play(0, url);
      } catch {
        if (voicedRef.current?.text === text) voicedRef.current.phase = "done";
        speakingRef.current = false;
        if (activeRef.current) { setError("The Mirror's voice is quiet right now; its words stay on the mirror."); startRecognition(); }
      }
    },
    [measure, startRecognition, stopRecognition, fetchVoice, holdSound, playSound]
  );

  /* THE VOICE DOES NOT WAIT FOR THE LAST WORD (founder, 2026-12-19: "HyperX takes too long to respond"): a reply that is still
     being written is read aloud piece by piece — the first paragraph is heard while the rest is still arriving. The ear rests
     from the moment the reply begins until the last piece has been heard. Call with the reply's id, its text so far, and
     whether it is finished; calling again with the same text changes nothing. */
  const feed = useCallback(
    (id: string, text: string, done: boolean) => {
      if (!activeRef.current) return;
      let f = feedRef.current;
      if (!f || f.id !== id) {
        holdSound();
        voicedRef.current = null;
        f = feedRef.current = { id, taken: 0, done: false, queue: [], playing: false, started: false };
        speakingRef.current = true; // the ear rests while the Mirror is answering
        stopRecognition();
        setPartial("");
        setLine("reflecting");
      }
      if (f.done) return;
      for (let p = nextVoicePiece(text, f.taken, done); p; p = nextVoicePiece(text, f.taken, done)) {
        f.taken = p.upTo;
        for (const part of splitForVoice(p.piece)) f.queue.push({ text: part });
      }
      if (done) f.done = true;
      /* the next two pieces are made at once, also while an earlier one is heard: no pause between them */
      const ahead = () => {
        for (const q of f.queue.slice(0, 2)) q.url ??= fetchVoice(q.text).catch(() => null);
      };
      ahead();
      const settle = () => {
        if (feedRef.current !== f) return;
        feedRef.current = null;
        speakingRef.current = false;
        if (!activeRef.current) return;
        const c = ctxRef.current;
        const s = streamRef.current;
        if (c && s) measure(c, c.createMediaStreamSource(s));
        setLine(mutedRef.current ? "muted" : "listening");
        startRecognition();
      };
      const pump = () => {
        const g = feedRef.current;
        if (g !== f || g.playing) return;
        const item = g.queue.shift();
        if (!item) {
          if (g.done) settle();
          return;
        }
        g.playing = true;
        void (item.url ?? fetchVoice(item.text).catch(() => null)).then((url) => {
          if (feedRef.current !== g || !activeRef.current) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          if (!url) {
            g.playing = false;
            pump();
            return;
          }
          ahead();
          playSound(url, () => {
            if (feedRef.current === g) holdSound();
            g.playing = false;
            pump();
          });
          g.started = true;
          setLine("speaking");
        });
      };
      pump();
    },
    [fetchVoice, measure, startRecognition, stopRecognition, holdSound, playSound]
  );

  /* the line reads the real chat status while open */
  useEffect(() => {
    if (!activeRef.current || speakingRef.current || mutedRef.current) return;
    setLine(opts.reflecting ? "reflecting" : "listening");
  }, [opts.reflecting]);
  /* a loud-enough real input marks the visitor as speaking */
  useEffect(() => {
    setLine((l) => (l === "listening" && level > 0.12 ? "speaking-user" : l === "speaking-user" && level <= 0.12 ? "listening" : l));
  }, [level]);

  useEffect(() => veil, [veil]);
  useEffect(() => {
    let watch = 0;
    const turned = () => {
      window.clearInterval(watch);
      if (!activeRef.current) return;
      if (!document.hidden) {
        /* back in the light: the ear is woken; a phone that took the microphone away for good is told in words */
        void ctxRef.current?.resume().catch(() => undefined);
        if (streamRef.current?.getAudioTracks().some((tr) => tr.readyState === "ended")) {
          veil();
          setError("Your phone closed the microphone while the screen was off. Press Entangle to speak again.");
        }
        return;
      }
      /* in the dark the line listens with its own ear (the browser's own one rests with the screen) */
      earModeRef.current = "house";
      stopRecognition();
      houseStartRef.current();
      lastVoiceRef.current = Date.now();
      watch = window.setInterval(() => {
        if (speakingRef.current || reflectingRef.current || hearingRef.current) {
          if (!pausedRef.current) { lastVoiceRef.current = Date.now(); return; }
        }
        if (Date.now() - lastVoiceRef.current > (pausedRef.current ? DARK_PAUSED_MS : DARK_QUIET_MS)) {
          window.clearInterval(watch);
          veil();
        }
      }, 10_000);
    };
    document.addEventListener("visibilitychange", turned);
    return () => {
      window.clearInterval(watch);
      document.removeEventListener("visibilitychange", turned);
    };
  }, [veil, stopRecognition]);

  /** the reply being voiced and how much of it has been spoken (0..1); null when nothing is being voiced */
  const voicing = useCallback((): { text: string; frac: number; phase: "waiting" | "playing" | "done" } | null => {
    const v = voicedRef.current;
    if (!v) return null;
    if (v.phase === "done") return { text: v.text, frac: 1, phase: "done" };
    const el = v.el;
    const frac = el && el.duration > 0 && Number.isFinite(el.duration) ? Math.min(1, el.currentTime / el.duration) : 0;
    return { text: v.text, frac: v.phase === "playing" ? frac : 0, phase: v.phase };
  }, []);

  return { line, level, subscribeLevel, partial, error, earOk, bridge, veil, toggleMute, paused, setPause, speak, feed, voicing, open: line !== "veiled" && line !== "error" };
}
