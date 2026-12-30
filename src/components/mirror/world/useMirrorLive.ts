"use client";

/* THE MIRROR'S LIVE VOICE — one real-time line, both ways.
   The Bridge (a visitor's tap) asks for the microphone, takes a one-use token from /api/mirror-live/token (the house key never leaves the
   server) and opens ONE socket straight to the live voice engine. The microphone is captured at the device's own rate and brought down to
   16 kHz PCM inside an AudioWorklet; the Mirror's reply arrives as 24 kHz PCM, is scheduled gaplessly, and is stopped the instant the visitor
   speaks over it (the engine's own `interrupted`). Both streams are measured by analysers: that real level — and nothing invented — drives
   the sphere. Veil = the microphone's tracks are disabled while the line stays open; End/close = every track, context and socket is shut.
   Nothing starts by itself, no raw audio is stored, and when the line cannot open the caller falls back to the text stone / the older voice. */

import { useCallback, useEffect, useRef, useState } from "react";
import { useMirror } from "@/lib/mirror-store";
import type { Session, LiveServerMessage } from "@google/genai";

import { callOpensIn, detectSpokenLanguage, shouldSwitch, type SpokenLang } from "@/lib/mirror/spoken-language";

export type LiveStatus = "off" | "connecting" | "live";
export type LiveMode = "idle" | "listening" | "speaking";
export type LiveTurn = { user: string; mirror: string; at: number };
export type SphereRead = { low: number; mid: number; high: number; mode: LiveMode };

/** quiet this long after the Mirror finishes, and the line goes on hold */
export const HOLD_AFTER_MS = 8000;
/** the voice level that wakes a held line */
export const HOLD_WAKE_LEVEL = 0.09;
/** ~64 ms frames kept while held: about half a second */
const HOLD_KEEP_FRAMES = 8;
/** a hidden tab or locked phone with two minutes of silence closes the line */
const HIDDEN_IDLE_MS = 120_000;
/** an open line in plain sight with no voice from either side for four minutes closes too (no credits spent on an orb left open) */
const OPEN_IDLE_MS = 240_000;

/* mic float32 @ device rate → Int16 PCM @ 16 kHz, in ~64 ms frames */
const WORKLET = `
class MirrorPcm extends AudioWorkletProcessor {
  constructor() { super(); this.ratio = sampleRate / 16000; this.phase = 0; this.sum = 0; this.n = 0; this.buf = []; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.sum += ch[i]; this.n++; this.phase += 1;
      if (this.phase >= this.ratio) {
        this.phase -= this.ratio;
        this.buf.push(this.sum / this.n); this.sum = 0; this.n = 0;
      }
    }
    if (this.buf.length >= 1024) {
      const out = new Int16Array(this.buf.length);
      for (let i = 0; i < out.length; i++) { const s = Math.max(-1, Math.min(1, this.buf[i])); out[i] = s < 0 ? s * 32768 : s * 32767; }
      this.port.postMessage(out.buffer, [out.buffer]);
      this.buf = [];
    }
    return true;
  }
}
registerProcessor('mirror-pcm', MirrorPcm);
`;

function b64FromBytes(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function band(data: Uint8Array, a: number, b: number): number {
  let s = 0;
  for (let i = a; i < b; i++) s += data[i];
  return s / ((b - a) * 255);
}

/** the microphone's level on the device (0..1), read even while the line is on hold */
function levelOf(an: AnalyserNode | null, data: Uint8Array): number {
  if (!an) return 0;
  an.getByteFrequencyData(data as unknown as Uint8Array<ArrayBuffer>);
  return Math.min(1, band(data, 0, 6) * 1.5) + Math.min(1, band(data, 6, 28) * 1.7) + Math.min(1, band(data, 28, 64) * 1.9);
}

/* the channel's own memory travels with the call: the last exchanges of the Mirror's chat, so the voice continues the one conversation */
function recentWords(): string {
  try {
    const ms = useMirror.getState().sessions.interplanetary.messages.slice(-4);
    return ms.map((m) => `Visitor: ${(m.query ?? "").slice(0, 280)}\nMirror: ${(m.text ?? "").slice(0, 420)}`).join("\n\n").slice(0, 2400);
  } catch {
    return "";
  }
}

/** the live engine's own words for "the account's spending cap is reached" — told plainly to the visitor */
/* (founder, 2026-12-20: "we don't want this message") a refused line says nothing on the screen — the call simply continues on the
   house line; the reason is kept for the console only */
function lineRefusal(reason: string): string {
  if (reason) console.warn("[mirror-live] line refused:", reason.slice(0, 200));
  return "";
}

export function useMirrorLive(opts: {
  lang: string;
  scope?: string | null;
  recent?: () => string;
  /** the line was refused in its first moments (the caller opens the house line instead) */
  onLost?: (reason: string) => void;
}) {
  const onLostRef = useRef(opts.onLost);
  onLostRef.current = opts.onLost;
  /* the language is read at most twice per spoken turn: at 4 words, and again at 10 if the first reading was not clear */
  const langReadRef = useRef(0);
  const [status, setStatus] = useState<LiveStatus>("off");
  const [veiled, setVeiledState] = useState(false);
  const [mode, setMode] = useState<LiveMode>("idle");
  const [caption, setCaption] = useState<{ user: string; mirror: string }>({ user: "", mirror: "" });
  /* WORDS IN STEP WITH THE VOICE — each piece of the Mirror's transcript is held until the audio it belongs to begins to play
     (the transcript arrives faster than the voice speaks); a finished turn joins the record only when its voice has finished */
  const revealRef = useRef<{ text: string; at: number }[]>([]);
  const lastStartRef = useRef(0);
  const flushTimerRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<LiveTurn[]>([]);

  const langRef = useRef(opts.lang);
  langRef.current = opts.lang;
  /* THE VOICE HAS ITS OWN LANGUAGE (founder, 2026-12-29) — the page's language only opens the first call. What the visitor speaks is
     kept here for this visit: it never moves the page, and changing the page never moves a call. Nothing is saved. */
  const [heardLang, setHeardLang] = useState<SpokenLang | null>(null);
  const callLangRef = useRef<string | null>(null);
  /* a mini Mirror's line: its scope (voice and focus on the server) and its own thread's memory */
  const scopeRef = useRef(opts.scope ?? null);
  scopeRef.current = opts.scope ?? null;
  const recentRef = useRef(opts.recent);
  recentRef.current = opts.recent;
  const sessionRef = useRef<Session | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nodeRef = useRef<AudioWorkletNode | null>(null);
  const outAnRef = useRef<AnalyserNode | null>(null);
  const inAnRef = useRef<AnalyserNode | null>(null);
  const outData = useRef<Uint8Array>(new Uint8Array(0));
  const inData = useRef<Uint8Array>(new Uint8Array(0));
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextRef = useRef(0);
  const veiledRef = useRef(false);
  /* ON HOLD (founder, 2026-12-13): after the Mirror has finished speaking, a quiet visitor costs nothing — the microphone stops
     sending, keeps listening on the device, and the line wakes by itself the moment they speak (the last half second is kept, so
     the first word is not lost) */
  const [held, setHeldState] = useState(false);
  const heldRef = useRef(false);
  const holdBufRef = useRef<ArrayBuffer[]>([]);
  const mirrorDoneAtRef = useRef(0);
  const userVoiceAtRef = useRef(0);
  const wasSpeakingRef = useRef(false);
  const openingRef = useRef(false);
  /* THE LINE THAT HEALS ITSELF (audit 2026-12-16): Google closes a live session every ~10 minutes; the handle it gives lets a
     fresh line pick up the same conversation, quietly, with the microphone and the audio kept as they are */
  const handleRef = useRef<string | null>(null);
  const healingRef = useRef(false);
  const healRef = useRef<() => void>(() => {});
  const openedAtRef = useRef(0);
  /** the line has spoken at least once (a line closing before that was refused, not ended) */
  const heardRef = useRef(false);
  const lostBeforeLiveRef = useRef<string | null>(null);
  /** the last refusal was the visitor's plan (no other line may stand in for it) */
  const lockedRef = useRef(false);
  const turnRef = useRef({ user: "", mirror: "" });

  /* the sphere reads these every frame — no React state per frame */
  const read = useCallback((): SphereRead => {
    const speaking = sourcesRef.current.length > 0;
    const an = speaking ? outAnRef.current : veiledRef.current ? null : inAnRef.current;
    const data = speaking ? outData.current : inData.current;
    if (!an) return { low: 0, mid: 0, high: 0, mode: "idle" };
    an.getByteFrequencyData(data as unknown as Uint8Array<ArrayBuffer>);
    const low = Math.min(1, band(data, 0, 6) * 1.5);
    const mid = Math.min(1, band(data, 6, 28) * 1.7);
    const high = Math.min(1, band(data, 28, 64) * 1.9);
    const m: LiveMode = speaking ? "speaking" : low + mid + high > 0.07 ? "listening" : "idle";
    return { low, mid, high, mode: m };
  }, []);

  /* the pill and the captions follow the mode a few times a second (state only when it changes); the Mirror's words appear as
     their audio starts */
  useEffect(() => {
    if (status !== "live") {
      setMode("idle");
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      const speakingNow = sourcesRef.current.length > 0;
      if (wasSpeakingRef.current && !speakingNow) mirrorDoneAtRef.current = now;
      wasSpeakingRef.current = speakingNow;
      if (!speakingNow && !veiledRef.current) {
        const voiceLevel = levelOf(inAnRef.current, inData.current);
        if (voiceLevel > HOLD_WAKE_LEVEL) userVoiceAtRef.current = now;
        if (heldRef.current && voiceLevel > HOLD_WAKE_LEVEL) {
          /* the visitor speaks again: the kept half second goes first, then the line is open */
          const s = sessionRef.current;
          const kept = holdBufRef.current;
          holdBufRef.current = [];
          heldRef.current = false;
          setHeldState(false);
          if (s) for (const f of kept) { try { s.sendRealtimeInput({ audio: { data: b64FromBytes(new Uint8Array(f)), mimeType: "audio/pcm;rate=16000" } }); } catch { /* closing */ } }
        } else if (!heldRef.current && mirrorDoneAtRef.current > userVoiceAtRef.current && now - mirrorDoneAtRef.current > HOLD_AFTER_MS) {
          heldRef.current = true;
          setHeldState(true);
          try { sessionRef.current?.sendRealtimeInput({ audioStreamEnd: true }); } catch { /* closing */ }
        }
      } else if (speakingNow && heldRef.current) {
        heldRef.current = false;
        setHeldState(false);
      }
      if (document.hidden) return;
      const next = speakingNow ? "speaking" : veiledRef.current ? "idle" : read().mode;
      setMode((p) => (p === next ? p : next));
      const at = ctxRef.current?.currentTime ?? Infinity;
      const shown = revealRef.current.filter((c) => c.at <= at + 0.05).map((c) => c.text).join("");
      setCaption((c) => (c.mirror === shown ? c : { ...c, mirror: shown }));
    }, 100);
    return () => window.clearInterval(id);
  }, [status, read]);

  /* a finished turn leaves the caption and joins the transcript */
  const commit = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    revealRef.current = [];
    langReadRef.current = 0;
    const c = turnRef.current;
    if (!c.user.trim() && !c.mirror.trim()) return;
    const item = { user: c.user.trim(), mirror: c.mirror.trim(), at: Date.now() };
    turnRef.current = { user: "", mirror: "" };
    handleRef.current = null;
    healingRef.current = false;
    setTurns((p) => [...p, item].slice(-80));
    setCaption({ user: "", mirror: "" });
  }, []);

  const stopMirrorAudio = useCallback(() => {
    sourcesRef.current.forEach((s) => {
      try { s.stop(); } catch { /* already ended */ }
    });
    sourcesRef.current = [];
    nextRef.current = 0;
  }, []);

  /* THE CALL'S METER: every key opens one line; when it is over the server is told, so its clock can stop (the time is the server's own) */
  const linesRef = useRef<string[]>([]);
  const hangUp = useCallback((keepLast = false) => {
    const over = keepLast ? linesRef.current.splice(0, linesRef.current.length - 1) : linesRef.current.splice(0);
    for (const line of over) {
      const body = JSON.stringify({ line });
      if (!navigator.sendBeacon?.("/api/mirror-live/end", new Blob([body], { type: "application/json" })))
        void fetch("/api/mirror-live/end", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  }, []);
  useEffect(() => {
    const leave = () => hangUp();
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [hangUp]);

  const teardown = useCallback(() => {
    hangUp();
    stopMirrorAudio();
    try { nodeRef.current?.port.close(); nodeRef.current?.disconnect(); } catch { /* gone */ }
    nodeRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    outAnRef.current = null;
    inAnRef.current = null;
    const s = sessionRef.current;
    sessionRef.current = null;
    try { s?.close(); } catch { /* already closed */ }
    veiledRef.current = false;
    setVeiledState(false);
    heldRef.current = false;
    setHeldState(false);
    holdBufRef.current = [];
    mirrorDoneAtRef.current = 0;
    userVoiceAtRef.current = 0;
    wasSpeakingRef.current = false;
    turnRef.current = { user: "", mirror: "" };
    revealRef.current = [];
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, [hangUp, stopMirrorAudio]);

  const close = useCallback(() => {
    commit();
    teardown();
    setStatus("off");
    setCaption({ user: "", mirror: "" });
  }, [commit, teardown]);
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; }, [close]);

  const queueAudio = useCallback((b64: string) => {
    const ctx = ctxRef.current;
    const an = outAnRef.current;
    if (!ctx || !an) return;
    if (ctx.state === "suspended") void ctx.resume();
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const pcm = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
    const f32 = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) f32[i] = pcm[i] / 32768;
    const buf = ctx.createBuffer(1, f32.length, 24000);
    buf.copyToChannel(f32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(an);
    const at = Math.max(ctx.currentTime + 0.02, nextRef.current);
    src.start(at);
    lastStartRef.current = at;
    nextRef.current = at + buf.duration;
    sourcesRef.current.push(src);
    src.onended = () => {
      sourcesRef.current = sourcesRef.current.filter((s) => s !== src);
    };
  }, []);

  const onMessage = useCallback(
    (m: LiveServerMessage) => {
      const ru = m.sessionResumptionUpdate;
      if (ru?.resumable && ru.newHandle) handleRef.current = ru.newHandle;
      if (m.goAway) healRef.current();
      const sc = m.serverContent;
      if (!sc) return;
      if (sc.interrupted) {
        stopMirrorAudio();
        commit();
      }
      for (const p of sc.modelTurn?.parts ?? []) {
        if (p.inlineData?.data) {
          heardRef.current = true;
          queueAudio(p.inlineData.data);
        }
      }
      if (sc.inputTranscription?.text) {
        /* the visitor speaks again: a turn still finishing its voice joins the record first */
        if (flushTimerRef.current !== null) commit();
        turnRef.current.user += sc.inputTranscription.text;
        setCaption((c) => ({ ...c, user: turnRef.current.user }));
        /* THE LANGUAGE THE VISITOR SPEAKS (founder, 2026-12-23): read from the words as they arrive; on a clear change the
           voice keeps that language (a reconnected line and the next call too). The page stays as the visitor chose it */
        const words = turnRef.current.user.trim().split(/\s+/).length;
        const due = langReadRef.current === 0 ? 4 : langReadRef.current === 1 ? 10 : Infinity;
        if (words >= due) {
          const guess = detectSpokenLanguage(turnRef.current.user);
          langReadRef.current = guess ? 2 : langReadRef.current + 1;
          if (shouldSwitch(callLangRef.current ?? langRef.current, guess)) {
            callLangRef.current = guess.lang;
            setHeardLang(guess.lang);
          }
        }
      }
      if (sc.outputTranscription?.text) {
        if (flushTimerRef.current !== null) commit();
        turnRef.current.mirror += sc.outputTranscription.text;
        const now = ctxRef.current?.currentTime ?? 0;
        const prev = revealRef.current.at(-1)?.at ?? 0;
        revealRef.current.push({ text: sc.outputTranscription.text, at: Math.max(prev, sourcesRef.current.length ? lastStartRef.current : now) });
      }
      if (sc.turnComplete) {
        /* the record waits for the voice to finish, so the words never run ahead of it */
        const ctx = ctxRef.current;
        const wait = ctx ? Math.max(0, nextRef.current - ctx.currentTime) : 0;
        if (wait < 0.05) commit();
        else flushTimerRef.current = window.setTimeout(() => commit(), Math.round(wait * 1000) + 120);
      }
    },
    [queueAudio, stopMirrorAudio, commit]
  );

  /** A one-use key for a live line; with a handle, the key continues the earlier conversation. */
  const mintKey = useCallback(async (handle: string | null): Promise<{ token: string; model: string }> => {
    const res = await fetch("/api/mirror-live/token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recent: recentRef.current ? recentRef.current() : recentWords(), lang: callLangRef.current ?? langRef.current, scope: scopeRef.current ?? undefined, ...(handle ? { handle } : {}) }),
    });
    if (!res.ok) {
      const j = (await res.json().catch(() => null)) as { locked?: boolean; code?: string; error?: string; houseLine?: boolean } | null;
      /* the day's free uses of this Mirror are spent (HealX, Manifest): said plainly, no other line */
      if (res.status === 429 && j?.code === "trial_spent") {
        lockedRef.current = true;
        throw new Error(j.error || "Today's 3 free answers here are used. They return tomorrow — or open this Mirror fully with a membership.");
      }
      if (res.status === 503 && j?.code === "makers_resting") {
        /* the house line answers instead: nothing to explain, the caller opens it */
        if (j.houseLine) throw new Error("");
        lockedRef.current = true;
        throw new Error("Voice calls are resting at the moment. You can still write to the Mirror.");
      }
      /* a Mirror whose voice the visitor's plan does not open: said plainly (no other line is opened for it) */
      if (res.status === 403 && (j?.locked || j?.code === "voice_closed" || j?.code === "voice_needs_plan")) {
        lockedRef.current = true;
        throw new Error(j?.code === "voice_closed" ? "The voice is resting just now. You can still write to the Mirror." : "Speaking with this Mirror opens with membership. You can still write to it.");
      }
      throw new Error(res.status === 501 ? "The live voice line is not yet placed." : "The live voice line could not be opened just now.");
    }
    const key = (await res.json()) as { token: string; model: string; line?: string };
    if (key.line) linesRef.current.push(key.line);
    return key;
  }, []);

  /** Dials one live session with a minted key; a line that closes by itself while live heals before it says goodbye. */
  const connectLine = useCallback(async ({ token, model }: { token: string; model: string }): Promise<Session> => {
    const { GoogleGenAI, Modality } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1alpha" } });
    let me: Session | null = null;
    return new Promise<Session>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => { if (!settled) { settled = true; reject(new Error("The live voice line did not answer.")); } }, 12000);
      ai.live
        .connect({
          model,
          config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {} },
          callbacks: {
            onopen: () => {},
            onmessage: (m: LiveServerMessage) => {
              if (!settled) { settled = true; window.clearTimeout(timer); }
              onMessage(m);
            },
            onerror: (e: unknown) => {
              if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error(e instanceof Error ? e.message : "The live voice line was refused.")); }
            },
            onclose: (ev: unknown) => {
              const reason = String((ev as { reason?: string } | null)?.reason ?? "");
              const code = Number((ev as { code?: number } | null)?.code ?? 0);
              /* REFUSED AT THE DOOR (founder, 2026-12-20: "Entangle is not working" — the engine closed every line at once with
                 1011, its monthly spending cap reached): a line that closes before it ever spoke is told in words and handed to the
                 caller, which opens the house line instead — never a button that silently flips back */
              const early = !!me && sessionRef.current === me && !heardRef.current && Date.now() - openedAtRef.current < 20000;
              if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error(lineRefusal(reason))); return; }
              /* closed in the instant between the connection and the line being kept: open() sees it and gives up */
              if (!sessionRef.current && !healingRef.current) { lostBeforeLiveRef.current = reason || "closed"; return; }
              if (!me || sessionRef.current !== me || healingRef.current) return;
              if (early || code === 1011) {
                teardown();
                setStatus("off");
                setError(lineRefusal(reason));
                onLostRef.current?.(reason);
                return;
              }
              if (handleRef.current) { healRef.current(); return; }
              teardown();
              setStatus("off");
              setError("The voice line closed. Open the Bridge again to continue.");
            },
          },
        })
        .then((s) => {
          me = s;
          if (!settled) { settled = true; window.clearTimeout(timer); }
          resolve(s);
        })
        .catch((e) => { if (!settled) { settled = true; window.clearTimeout(timer); } reject(e); });
    });
  }, [onMessage, teardown]);

  /** Opens the line. Resolves true when live; false when it could not open (the caller falls back — never a fake answer). */
  const open = useCallback(async (): Promise<boolean> => {
    if (sessionRef.current || openingRef.current) return sessionRef.current !== null;
    openingRef.current = true;
    callLangRef.current = callOpensIn(heardLang, langRef.current);
    lockedRef.current = false;
    setStatus("connecting");
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
        /* the little browsers inside Instagram, Facebook, TikTok… keep the microphone shut — say where it opens */
        const inApp = /FBAN|FBAV|Instagram|Line\/|TikTok|Snapchat|musical_ly/i.test(navigator.userAgent);
        throw new Error(inApp ? "This in-app browser keeps the microphone closed — open reflectme.space in Chrome or Safari to speak with the Mirror." : "This browser cannot open a live voice line.");
      }
      /* the sound is woken while the visitor's tap is still warm (Safari keeps a later one asleep), and the key, the SDK and the
         microphone are all asked for at once — the line opens in one wait instead of three (audit 2026-12-16) */
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const woke = ctx.resume().catch(() => {});
      const keyAsk = mintKey(null);
      keyAsk.catch(() => {});
      const sdk = import("@google/genai");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      await woke;
      const outAn = ctx.createAnalyser();
      outAn.fftSize = 256;
      outAn.smoothingTimeConstant = 0.72;
      outAn.connect(ctx.destination);
      outAnRef.current = outAn;
      outData.current = new Uint8Array(outAn.frequencyBinCount);
      const inAn = ctx.createAnalyser();
      inAn.fftSize = 256;
      inAn.smoothingTimeConstant = 0.72;
      inAnRef.current = inAn;
      inData.current = new Uint8Array(inAn.frequencyBinCount);

      const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
      try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
      const src = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, "mirror-pcm");
      nodeRef.current = node;
      src.connect(inAn);
      src.connect(node);

      await sdk;
      lostBeforeLiveRef.current = null;
      const session = await connectLine(await keyAsk);
      if (lostBeforeLiveRef.current !== null) {
        const why = lostBeforeLiveRef.current;
        lostBeforeLiveRef.current = null;
        try { session.close(); } catch { /* already closed */ }
        throw new Error(lineRefusal(why));
      }
      sessionRef.current = session;

      node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        const s = sessionRef.current;
        if (!s || veiledRef.current) return;
        if (heldRef.current) {
          holdBufRef.current.push(e.data);
          if (holdBufRef.current.length > HOLD_KEEP_FRAMES) holdBufRef.current.shift();
          return;
        }
        try { s.sendRealtimeInput({ audio: { data: b64FromBytes(new Uint8Array(e.data)), mimeType: "audio/pcm;rate=16000" } }); } catch { /* socket closing */ }
      };
      veiledRef.current = false;
      setVeiledState(false);
      openedAtRef.current = Date.now();
      heardRef.current = false;
      setStatus("live");
      return true;
    } catch (err) {
      teardown();
      setStatus("off");
      const name = err instanceof Error ? err.name : "";
      /* a refused line (empty message) is quiet: the caller continues on the house line */
      setError(name === "NotAllowedError" ? "The microphone was not allowed — the writing stone is open." : err instanceof Error && err.message ? err.message.slice(0, 140) : err instanceof Error && err.message === "" ? null : "The live voice line could not be opened.");
      return false;
    } finally {
      openingRef.current = false;
    }
  }, [onMessage, teardown, mintKey, connectLine, heardLang]);

  /* the healing itself: a new key carrying the handle, a new line, the old one let go — the visitor hears no seam */
  useEffect(() => {
    healRef.current = () => {
      if (healingRef.current || !sessionRef.current) return;
      const handle = handleRef.current;
      if (!handle) return;
      healingRef.current = true;
      const old = sessionRef.current;
      void (async () => {
        try {
          const next = await connectLine(await mintKey(handle));
          if (sessionRef.current !== old) { try { next.close(); } catch { /* gone */ } hangUp(); return; }
          sessionRef.current = next;
          try { old.close(); } catch { /* already closed */ }
          hangUp(true);
        } catch {
          if (sessionRef.current === old) {
            teardown();
            setStatus("off");
            setError("The voice line closed. Open the Bridge again to continue.");
          }
        } finally {
          healingRef.current = false;
        }
      })();
    };
  }, [connectLine, mintKey, teardown]);

  /* a line left open with nobody speaking is closed — two minutes in a hidden tab or locked phone, four in plain sight. No battery,
     no credits spent on silence (a visitor still speaking, or the Mirror still answering, keeps the line) */
  useEffect(() => {
    if (status !== "live") return;
    let timer: number | null = null;
    const check = () => {
      if (timer !== null) { window.clearTimeout(timer); timer = null; }
      const limit = () => (document.hidden ? HIDDEN_IDLE_MS : OPEN_IDLE_MS);
      const idle = () => {
        const last = Math.max(userVoiceAtRef.current, mirrorDoneAtRef.current, openedAtRef.current);
        const quiet = Date.now() - last > limit();
        if (quiet && sourcesRef.current.length === 0) {
          closeRef.current();
          if (!document.hidden) setError("The voice line rested after a long silence. Tap the orb to speak again.");
          return;
        }
        timer = window.setTimeout(idle, 30_000);
      };
      timer = window.setTimeout(idle, Math.min(limit(), 30_000));
    };
    document.addEventListener("visibilitychange", check);
    check();
    return () => { document.removeEventListener("visibilitychange", check); if (timer !== null) window.clearTimeout(timer); };
  }, [status]);

  /** Veil: the microphone's tracks are disabled; the line stays open (the Mirror can still answer typed words). */
  const setVeiled = useCallback((v: boolean) => {
    veiledRef.current = v;
    setVeiledState(v);
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !v));
    if (v) {
      try { sessionRef.current?.sendRealtimeInput({ audioStreamEnd: true }); } catch { /* closing */ }
    }
  }, []);

  /** The writing stone speaks into the same live line. */
  const sendText = useCallback((text: string): boolean => {
    const s = sessionRef.current;
    const clean = text.trim();
    if (!s || !clean) return false;
    userVoiceAtRef.current = Date.now(); // typed words keep the line awake too
    try {
      s.sendRealtimeInput({ text: clean });
    } catch {
      return false;
    }
    commit();
    turnRef.current = { user: clean, mirror: "" };
    setCaption({ user: clean, mirror: "" });
    return true;
  }, [commit]);

  useEffect(() => () => teardown(), [teardown]);

  /* THE SCREEN STAYS AWAKE WHILE YOU TALK (founder, 2026-12-23): a live, unpaused line holds the screen on (Screen Wake Lock);
     the pause (held), the veil or the end of the call lets it rest again. The browser drops the lock when the page hides,
     so it is taken again when the page returns. Where the browser has no wake lock, nothing changes. */
  const awake = status === "live" && !held && !veiled;
  useEffect(() => {
    if (!awake || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    let gone = false;
    const take = async () => {
      if (gone || document.visibilityState !== "visible") return;
      try {
        lock = await (navigator as Navigator & { wakeLock: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen");
        if (gone) void lock.release().catch(() => {});
      } catch {
        lock = null; // refused (battery saver, no gesture yet): the screen simply follows its own settings
      }
    };
    const onVisible = () => { if (document.visibilityState === "visible") void take(); };
    void take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, [awake]);

  /* a new conversation starts clean: the spoken turns of the last one do not follow it (founder, 2026-12-17) */
  const clearTurns = useCallback(() => setTurns([]), []);
  const wasLocked = useCallback(() => lockedRef.current, []);
  return { status, veiled, held, mode, caption, turns, error, read, open, close, setVeiled, sendText, clearTurns, wasLocked, voiceLang: heardLang ?? opts.lang };
}
