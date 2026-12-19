"use client";

/* THE CHAMBER'S VOICE LINE — the Bridge and the Veil, made of real parts only.
   Bridge (a visitor's tap): asks the browser for the microphone, listens with the browser's own ear for live transcription, and measures the real
   input level (Web Audio, normalised RMS) — that level, and only that, drives the avatar. Reflecting/speaking follow the real chat status and the
   real playback of the reply's voice (the house voice through /api/tts, analysed as it plays).
   Veil / End: every track stops, recognition aborts, the audio context closes — no capture and no transmission while veiled. Nothing starts by itself,
   no raw audio is kept, and a failure falls back to the text stone (never a fake answer). */

import { useCallback, useEffect, useRef, useState } from "react";
import { chosenVoiceFields } from "@/lib/mirror/chosen-voice";

export type Line = "veiled" | "requesting" | "listening" | "speaking-user" | "muted" | "reflecting" | "speaking" | "error";
type Rec = { start(): void; stop(): void; abort(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null };
type RecCtor = new () => Rec;

const LANG: Record<string, string> = { en: "en-US", sq: "sq-AL", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-PT", ru: "ru-RU", ja: "ja-JP", zh: "zh-CN", ko: "ko-KR", ar: "ar-SA", hi: "hi-IN", tr: "tr-TR" };

export function ownEarAvailable(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return typeof w.SpeechRecognition === "function" || typeof w.webkitSpeechRecognition === "function";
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

export function useChamberVoice(opts: { lang: string; reflecting: boolean; onFinal: (text: string) => void; persona?: () => "mirror" | "healx" | "hyperx" }) {
  const [line, setLine] = useState<Line>("veiled");
  const [level, setLevel] = useState(0);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [earOk, setEarOk] = useState(true);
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onFinalRef = useRef(opts.onFinal);
  onFinalRef.current = opts.onFinal;
  const langRef = useRef(opts.lang);
  langRef.current = opts.lang;
  const smooth = useRef(0);
  const tokenRef = useRef(0);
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

  const stopRecognition = useCallback(() => {
    const r = recRef.current;
    recRef.current = null;
    if (r) {
      r.onresult = r.onerror = r.onend = null;
      try { r.abort(); } catch { /* already ended */ }
    }
    setPartial("");
  }, []);

  const startRecognition = useCallback(() => {
    if (!activeRef.current || mutedRef.current || speakingRef.current || recRef.current) return;
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as RecCtor | undefined;
    if (!Ctor) { setEarOk(false); return; }
    try {
      const r = new Ctor();
      r.lang = LANG[langRef.current] ?? "en-US";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e: unknown) => {
        const ev = e as { resultIndex: number; results: { length: number; [i: number]: { isFinal: boolean; 0?: { transcript?: string } } } };
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const text = res?.[0]?.transcript ?? "";
          if (res.isFinal) { if (text.trim()) onFinalRef.current(text.trim()); }
          else interim += text;
        }
        setPartial(interim);
      };
      r.onerror = (e: unknown) => {
        const code = (e as { error?: string })?.error;
        if (code === "not-allowed" || code === "service-not-allowed") { setError("Speech recognition was not allowed. Your words can still be typed on the stone."); setEarOk(false); }
      };
      r.onend = () => {
        recRef.current = null;
        setPartial("");
        /* the ear rests between phrases — it wakes again only while the line is open, unmuted and the mirror is not speaking */
        if (activeRef.current && !mutedRef.current && !speakingRef.current) window.setTimeout(startRecognition, 250);
      };
      recRef.current = r;
      r.start();
    } catch {
      recRef.current = null;
      setEarOk(false);
    }
  }, []);

  /* THE VEIL / END — everything is released, idempotently */
  const veil = useCallback(() => {
    tokenRef.current++;
    activeRef.current = false;
    mutedRef.current = false;
    speakingRef.current = false;
    stopRecognition();
    stopLevel();
    try { audioRef.current?.pause(); } catch { /* quiet */ }
    audioRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    const ctx = ctxRef.current;
    ctxRef.current = null;
    if (ctx && ctx.state !== "closed") void ctx.close().catch(() => undefined);
    setLine("veiled");
  }, [stopLevel, stopRecognition]);

  /* THE BRIDGE — only on the visitor's own tap */
  const bridge = useCallback(async () => {
    if (activeRef.current || line === "requesting") return;
    setError(null);
    setEarOk(ownEarAvailable());
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open a microphone. You can write on the stone instead.");
      setLine("error");
      return;
    }
    const token = ++tokenRef.current;
    setLine("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      /* the visitor may have veiled while the permission prompt stood: release at once */
      if (tokenRef.current !== token) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      activeRef.current = true;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      measure(ctx, ctx.createMediaStreamSource(stream));
      setLine("listening");
      startRecognition();
    } catch (e) {
      if (tokenRef.current !== token) return;
      const name = (e as { name?: string })?.name;
      setError(name === "NotAllowedError" ? "Microphone permission was denied. You can write on the stone instead." : name === "NotFoundError" ? "No microphone was found. You can write on the stone instead." : "The microphone could not be opened. You can write on the stone instead.");
      setLine("error");
    }
  }, [line, measure, startRecognition]);

  /* MUTE — capture and recognition stop, not just the animation */
  const toggleMute = useCallback(() => {
    if (!activeRef.current) return;
    mutedRef.current = !mutedRef.current;
    streamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = !mutedRef.current; });
    if (mutedRef.current) { stopRecognition(); setLevel(0); setLine("muted"); }
    else { setLine("listening"); startRecognition(); }
  }, [startRecognition, stopRecognition]);

  /* THE MIRROR'S VOICE — the house voice reads a reply; its real output level drives the avatar; the ear rests meanwhile (no feedback) */
  const speak = useCallback(
    async (text: string) => {
      if (!activeRef.current || !text.trim()) return;
      voicedRef.current = { text, el: null, phase: "waiting" };
      /* A LONG ANSWER IS READ WHOLE (founder, 2026-12-19: HyperX's nine movements): the reply is read in parts of at most ~1700
         characters, cut at paragraph or sentence ends; the next part is fetched while the current one plays */
      const parts = splitForVoice(text);
      const persona = personaRef.current?.();
      const fetchPart = async (part: string): Promise<string> => {
        const body =
          persona === "healx"
            /* HealX always speaks as her own kind woman's voice, whatever voice is chosen elsewhere (founder, 2026-12-19) */
            ? { text: part, voice: "sage", engine: "google", persona: "healx", pace: 0.88 }
            : persona === "hyperx"
              /* HyperX: Google reads the Z.ai analysis in the researcher's clear voice (founder, 2026-12-19) */
              ? { text: part, voice: "sage", engine: "google", persona: "hyperx", pace: 0.97 }
              : { text: part, voice: "sage", engine: "google", persona: "mirror", pace: 0.92, ...chosenVoiceFields() };
        const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error("quiet");
        return URL.createObjectURL(await res.blob());
      };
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
        const el = new Audio(url);
        audioRef.current = el;
        voicedRef.current.el = el;
        el.addEventListener("playing", () => {
          if (voicedRef.current?.el === el) voicedRef.current.phase = "playing";
        });
        speakingRef.current = true;
        stopRecognition();
        const ctx = ctxRef.current;
        if (ctx) {
          const src = ctx.createMediaElementSource(el);
          src.connect(ctx.destination);
          measure(ctx, src);
        }
        /* the next part is made while this one is heard */
        const next = i + 1 < parts.length ? fetchPart(parts[i + 1]).catch(() => null) : null;
        const done = () => {
          URL.revokeObjectURL(url);
          if (audioRef.current === el) audioRef.current = null;
          if (next && activeRef.current && voicedRef.current?.text === text) {
            void next.then((u) => (u ? play(i + 1, u) : finish()));
            return;
          }
          finish();
        };
        el.onended = done;
        el.onerror = done;
        setLine("speaking");
        await el.play();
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
    [measure, startRecognition, stopRecognition]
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
    const off = () => { if (document.hidden && activeRef.current) veil(); };
    document.addEventListener("visibilitychange", off);
    return () => document.removeEventListener("visibilitychange", off);
  }, [veil]);

  /** the reply being voiced and how much of it has been spoken (0..1); null when nothing is being voiced */
  const voicing = useCallback((): { text: string; frac: number; phase: "waiting" | "playing" | "done" } | null => {
    const v = voicedRef.current;
    if (!v) return null;
    if (v.phase === "done") return { text: v.text, frac: 1, phase: "done" };
    const el = v.el;
    const frac = el && el.duration > 0 && Number.isFinite(el.duration) ? Math.min(1, el.currentTime / el.duration) : 0;
    return { text: v.text, frac: v.phase === "playing" ? frac : 0, phase: v.phase };
  }, []);

  return { line, level, subscribeLevel, partial, error, earOk, bridge, veil, toggleMute, speak, voicing, open: line !== "veiled" && line !== "error" };
}
