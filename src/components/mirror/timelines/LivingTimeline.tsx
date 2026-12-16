"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Compass, Eye, Footprints, Info, Maximize, MessageCircle, Minimize, Pause, Play, RotateCcw, Rewind, Send, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { speakWithBrowserVoice, stopBrowserVoice } from "@/lib/browser-voice";
import { CLASSIFICATION_LABEL, type LivingScene, type PhotoShot } from "@/lib/timelines/manifest";
import type { PhotoView } from "@/lib/timelines/photo/lift";
import type { EngineHandle, EngineState } from "@/lib/timelines/engine";

/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — the fullscreen experience (Akashic).               */
/*  The renderer loads only here, on entry, and is fully disposed on   */
/*  leaving; the conversation underneath is never touched. Narration   */
/*  never starts on its own.                                           */
/* ------------------------------------------------------------------ */

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function LivingTimeline({
  scene,
  lang = "en",
  onClose,
  onAsk,
  debug,
}: {
  scene: LivingScene;
  lang?: string;
  onClose: () => void;
  /** a question asked from inside the memory, with what the visitor is looking at; resolves to M.E's answer */
  onAsk?: (question: string, about?: string) => Promise<string | null>;
  /** test harnesses only: a fixed pixel ratio, the engine's handle, and a stand-in depth for photographs */
  debug?: { fixedDpr?: number; onEngine?: (h: EngineHandle) => void; depth?: (src: string, w: number, h: number) => Promise<{ data: Float32Array; width: number; height: number }> };
}) {
  const t = useT();
  const m = scene.manifest;
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<EngineHandle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"loading" | "ready" | "unsupported" | "failed">("loading");
  const [progress, setProgress] = useState<{ label: string; f: number }>({ label: "Reading the scene", f: 0 });
  const [state, setState] = useState<EngineState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const [echo, setEcho] = useState(1);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [full, setFull] = useState(false);
  const [stats, setStats] = useState(false);
  const [notice, setNotice] = useState(true);
  const [coarse] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const returnFocus = useRef<Element | null>(null);

  /* ---------- the engine: loaded on entry, disposed on leaving ---------- */
  useEffect(() => {
    returnFocus.current = document.activeElement;
    let alive = true;
    let handle: EngineHandle | null = null;
    const ac = new AbortController();
    abortRef.current = ac;
    void (async () => {
      const mod = await import("@/lib/timelines/engine");
      if (!alive) return;
      if (!mod.canRender()) {
        setPhase("unsupported");
        return;
      }
      try {
        /* a photographic memory: each photograph decoded, its depth read on this device, then lifted by the engine */
        const viewOf = async (shot: PhotoShot): Promise<PhotoView> => {
          const blob = await (await fetch(shot.src)).blob();
          const bmp = await createImageBitmap(blob);
          const scale = Math.min(1, 1600 / bmp.width);
          const W = Math.round(bmp.width * scale), H = Math.round(bmp.height * scale);
          const cv = document.createElement("canvas");
          cv.width = W; cv.height = H;
          const ctx = cv.getContext("2d")!;
          ctx.drawImage(bmp, 0, 0, W, H);
          bmp.close();
          const rgba = ctx.getImageData(0, 0, W, H).data;
          const d = debug?.depth ? await debug.depth(shot.src, W, H) : await (await import("@/lib/timelines/photo/depth")).estimateDepth(shot.src);
          return { rgba, width: W, height: H, depth: d.data, depthWidth: d.width, depthHeight: d.height, yaw: shot.yaw, hfov: shot.hfov, ...(shot.at ? { at: shot.at } : {}), ...(shot.weight ? { weight: shot.weight } : {}) };
        };
        let photo: { views: PhotoView[] } | undefined;
        if (scene.photo) {
          setProgress({ label: "Reading the depth of the memory", f: 0.04 });
          photo = { views: [] };
          for (const shot of scene.photo.shots) {
            photo.views.push(await viewOf(shot));
            if (!alive) return;
          }
        }
        handle = await mod.startEngine(stageRef.current!, m, {
          ...(photo ? { photo } : {}),
          mobile: coarse || window.innerWidth < 760,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onProgress: (label, f) => alive && setProgress({ label, f }),
          onState: (s) => alive && setState(s),
          signal: ac.signal,
          fixedDpr: debug?.fixedDpr,
        });
        if (!alive) {
          handle.dispose();
          return;
        }
        engineRef.current = handle;
        debug?.onEngine?.(handle);
        setPhase("ready");
        // views still being painted join the memory where they were taken, while the visitor is already inside
        if (scene.photo?.later) {
          try {
            for await (const shot of scene.photo.later) {
              if (!alive || !handle) break;
              const v = await viewOf(shot).catch(() => null);
              if (v && alive) await handle.addPhotoView(v);
            }
          } catch { /* a view that could not be painted is simply not there */ }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        console.error("[living-memory] the world could not be raised", err);
        if (alive) setPhase("failed");
      }
    })();
    return () => {
      alive = false;
      ac.abort();
      handle?.dispose();
      engineRef.current = null;
    };
  }, [m, scene.photo, coarse, attempt, debug]);

  /* ---------- narration: only when the visitor turns it on ---------- */
  const spokenRef = useRef<Set<number>>(new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voiceCache = useRef<Map<number, Promise<string | null>>>(new Map());
  const lastT = useRef(0);

  const voiceFor = useCallback(
    (i: number) => {
      let p = voiceCache.current.get(i);
      if (!p) {
        p = fetch("/api/tts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: scene.narration[i].text, voice: "aurora", chosen: true, engine: "google" }),
        })
          .then(async (r) => (r.ok && (r.headers.get("content-type") ?? "").startsWith("audio") ? URL.createObjectURL(await r.blob()) : null))
          .catch(() => null);
        voiceCache.current.set(i, p);
      }
      return p;
    },
    [scene]
  );

  const stopVoice = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    stopBrowserVoice();
  }, []);

  useEffect(() => {
    if (!state) return;
    const now = state.t;
    if (now < lastT.current - 0.5) {
      for (const i of Array.from(spokenRef.current)) if (scene.narration[i].at > now) spokenRef.current.delete(i);
      stopVoice();
      setCaption(null);
    }
    lastT.current = now;
    if (!voiceOn) return;
    if (!state.playing) {
      audioRef.current?.pause();
      return;
    }
    if (audioRef.current?.paused && audioRef.current.currentTime > 0 && !audioRef.current.ended) void audioRef.current.play().catch(() => {});
    scene.narration.forEach((seg, i) => {
      if (now >= seg.at - 10) void voiceFor(i);
      if (spokenRef.current.has(i) || now < seg.at || now > seg.at + 15) return;
      spokenRef.current.add(i);
      setCaption(seg.text);
      stopVoice();
      void voiceFor(i).then((url) => {
        if (!url) {
          speakWithBrowserVoice({ text: seg.text, lang, rate: 0.95 });
          return;
        }
        const a = new Audio(url);
        audioRef.current = a;
        a.onended = () => { if (audioRef.current === a) audioRef.current = null; };
        void a.play().catch(() => speakWithBrowserVoice({ text: seg.text, lang, rate: 0.95 }));
      });
    });
  }, [state, scene, voiceOn, voiceFor, stopVoice, lang]);

  useEffect(() => {
    const cache = voiceCache.current;
    return () => {
      stopVoice();
      for (const p of cache.values()) void p.then((u) => u && URL.revokeObjectURL(u));
    };
  }, [stopVoice]);

  /* ---------- leaving: everything released, focus back where it was ---------- */
  const leave = useCallback(() => {
    stopVoice();
    abortRef.current?.abort();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    onClose();
    const el = returnFocus.current as HTMLElement | null;
    window.setTimeout(() => el?.focus?.(), 0);
  }, [onClose, stopVoice]);

  const nextHotspot = useCallback(() => {
    if (!m.hotspots.length) return;
    const i = m.hotspots.findIndex((h) => h.objectId === selected);
    const next = m.hotspots[(i + 1) % m.hotspots.length];
    setSelected(next.objectId);
    engineRef.current?.lookAt(next.objectId);
  }, [m.hotspots, selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, textarea")) return;
      if (e.key === " " && !(e.target as HTMLElement | null)?.closest("button")) { e.preventDefault(); engineRef.current?.toggle(); }
      else if (e.key.toLowerCase() === "g") engineRef.current?.setJourney(!(state?.journey ?? false));
      else if (e.key.toLowerCase() === "i") setStats((x) => !x);
      else if (e.key.toLowerCase() === "r") engineRef.current?.resetView();
      else if (e.key === "Escape" && !document.fullscreenElement) leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state?.journey, leave]);

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    if (phase !== "ready") return;
    const id = window.setTimeout(() => setNotice(false), 10000);
    return () => window.clearTimeout(id);
  }, [phase]);

  /* ---------- the walking pad (touch) ---------- */
  const stickRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const stickId = useRef<number | null>(null);
  const moveStick = (e: React.PointerEvent) => {
    const el = stickRef.current;
    if (!el || stickId.current !== e.pointerId) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const mag = Math.min(1, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    const x = Math.cos(a) * mag, y = Math.sin(a) * mag;
    setKnob({ x, y });
    engineRef.current?.setStick(x, -y);
  };
  const endStick = () => {
    stickId.current = null;
    setKnob({ x: 0, y: 0 });
    engineRef.current?.setStick(0, 0);
  };

  const ask = async (q: string, about?: string) => {
    if (!q.trim() || !onAsk) return;
    setAskOpen(true);
    setAsking(true);
    setAnswer(null);
    const a = await onAsk(q.trim(), about).catch(() => null);
    setAsking(false);
    setAnswer(a ?? t("M.E could not answer just now."));
    setQuestion("");
  };

  const sel = selected ? m.hotspots.find((h) => h.objectId === selected) : null;
  const playing = state?.playing ?? false;

  return (
    <div ref={rootRef} className="lt-root" role="dialog" aria-modal="true" aria-label={m.title} data-testid="living-timeline">
      <div ref={stageRef} className="lt-stage" />

      {phase === "loading" && (
        <div className="lt-veil" role="status" aria-live="polite">
          <p className="lt-veil__title">{m.title}</p>
          <p className="lt-veil__label">{t(progress.label)}…</p>
          <div className="lt-bar" aria-hidden="true"><i style={{ width: `${Math.round(progress.f * 100)}%` }} /></div>
          <p className="lt-veil__note">{t(CLASSIFICATION_LABEL[m.classification])} — {m.context}</p>
          <button type="button" className="lt-btn lt-btn--ghost" onClick={leave}>{t("Cancel")}</button>
        </div>
      )}

      {(phase === "unsupported" || phase === "failed" || state?.lost) && (
        <div className="lt-veil lt-veil--story">
          <p className="lt-veil__title">{m.title}</p>
          <p className="lt-veil__label">
            {phase === "unsupported" ? t("This device cannot open the world itself. Here is its description.") : state?.lost ? t("The device's graphics were interrupted.") : t("The world could not be raised just now.")}
          </p>
          <div className="lt-story">
            <p><em>{t(CLASSIFICATION_LABEL[m.classification])}.</em> {m.context}</p>
            {scene.narration.map((n, i) => <p key={i}>{n.text}</p>)}
            {m.hotspots.length > 0 && <ul>{m.hotspots.map((h) => <li key={h.objectId}><strong>{h.label}</strong> — {h.question}</li>)}</ul>}
          </div>
          <div className="lt-row">
            {phase !== "unsupported" && <button type="button" className="lt-btn" onClick={() => { setState(null); setPhase("loading"); setAttempt((a) => a + 1); }}>{t("Try again")}</button>}
            <button type="button" className="lt-btn lt-btn--ghost" onClick={leave}>{t("Return to the conversation")}</button>
          </div>
        </div>
      )}

      {phase === "ready" && !state?.lost && (
        <>
          <header className="lt-top">
            <div className="lt-title">
              <button type="button" className="lt-ibtn" onClick={leave} aria-label={t("Return to the conversation")} title={t("Return to the conversation")} data-testid="lt-exit">
                <X aria-hidden="true" />
              </button>
              <div className="lt-title__words">
                <strong>{m.title}</strong>
                <span className={`lt-chip lt-chip--${m.classification}`}>{t(CLASSIFICATION_LABEL[m.classification])}{scene.origin === "sample" ? ` · ${t("sample")}` : scene.origin === "simplified" ? ` · ${t("A simplified preview")}` : ""}</span>
              </div>
            </div>
            <div className="lt-top__tools">
              <button type="button" className="lt-ibtn" onClick={() => setStats((x) => !x)} aria-pressed={stats} aria-label={t("Details")} title={t("Details")}>
                <Info aria-hidden="true" />
              </button>
              <button
                type="button"
                className="lt-ibtn"
                onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void rootRef.current?.requestFullscreen?.().catch(() => {}))}
                aria-label={full ? t("Leave fullscreen") : t("Fullscreen")}
                title={full ? t("Leave fullscreen") : t("Fullscreen")}
              >
                {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
              </button>
            </div>
          </header>

          {notice && (
            <div className="lt-notice" role="note">
              {scene.note ? <p>{t(scene.note)}</p> : null}
              <p>{t(coarse ? "Drag to look around. Use the pad to walk." : "Drag to look around. Walk with W A S D or the arrows; Q and E turn. Space pauses time.")}</p>
            </div>
          )}

          {stats && state && (
            <div className="lt-stats">
              <span>{state.fps} fps · {state.frameMs} ms</span>
              <span>{(state.splats / 1000).toFixed(0)}k splats</span>
              <span>×{state.dpr}</span>
              <p>{m.context}</p>
            </div>
          )}

          {state?.hotspots.filter((p) => p.visible).map((p) => {
            const hs = m.hotspots.find((x) => x.objectId === p.objectId)!;
            return (
              <button
                key={p.objectId}
                type="button"
                className={`lt-poi${p.near ? " lt-poi--near" : ""}${selected === p.objectId ? " lt-poi--on" : ""}`}
                style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
                onClick={() => { setSelected(p.objectId); engineRef.current?.lookAt(p.objectId); }}
                aria-label={hs.label}
              >
                <span aria-hidden="true" />
                {p.near && <em>{hs.label}</em>}
              </button>
            );
          })}

          {sel && (
            <aside className="lt-card" aria-live="polite">
              <button type="button" className="lt-card__x" onClick={() => setSelected(null)} aria-label={t("Close")}><X aria-hidden="true" /></button>
              <span className={`lt-chip lt-chip--${m.classification}`}>{t(CLASSIFICATION_LABEL[m.classification])}</span>
              <h3>{sel.label}</h3>
              <p>{sel.question}</p>
              {onAsk && (
                <button type="button" className="lt-btn" disabled={asking} onClick={() => void ask(sel.question, `${m.title} — ${sel.label}`)}>
                  <MessageCircle className="size-4" aria-hidden="true" /> {t("Ask M.E")}
                </button>
              )}
            </aside>
          )}

          {voiceOn && caption && <p className="lt-caption" aria-live="polite">{caption}</p>}

          {askOpen && (
            <form className="lt-ask" onSubmit={(e) => { e.preventDefault(); void ask(question, sel ? `${m.title} — ${sel.label}` : m.title); }}>
              {asking && <p className="lt-ask__answer">{t("M.E is answering…")}</p>}
              {answer && <p className="lt-ask__answer">{answer}</p>}
              <div className="lt-ask__row">
                <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t("Ask M.E about what you see…")} aria-label={t("Ask M.E about what you see")} autoFocus />
                <button type="submit" className="lt-ibtn" disabled={asking || !question.trim()} aria-label={t("Ask")}><Send aria-hidden="true" /></button>
                <button type="button" className="lt-ibtn" onClick={() => setAskOpen(false)} aria-label={t("Close")}><X aria-hidden="true" /></button>
              </div>
            </form>
          )}

          {coarse && (
            <div
              ref={stickRef}
              className="lt-stick"
              onPointerDown={(e) => { stickId.current = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); moveStick(e); }}
              onPointerMove={moveStick}
              onPointerUp={endStick}
              onPointerCancel={endStick}
              aria-label={t("Walk")}
              role="application"
            >
              <i style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
            </div>
          )}

          <footer className="lt-dock">
            <button type="button" className="lt-ibtn" onClick={() => engineRef.current?.toggle()} aria-label={playing ? t("Pause time") : t("Let time flow")} title={playing ? t("Pause time") : t("Let time flow")} data-testid="lt-play">
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="lt-ibtn"
              onClick={() => { const back = (state?.speed ?? 1) > 0; engineRef.current?.setSpeed(back ? -1.5 : 1); engineRef.current?.play(); }}
              aria-pressed={(state?.speed ?? 1) < 0}
              aria-label={t("Turn time back")}
              title={t("Turn time back")}
              data-testid="lt-reverse"
            >
              <Rewind aria-hidden="true" />
            </button>
            <input
              className="lt-scrub"
              type="range"
              min={0}
              max={m.sceneDuration}
              step={0.25}
              value={state?.t ?? 0}
              onChange={(e) => engineRef.current?.seek(Number(e.target.value))}
              aria-label={t("The timeline")}
              aria-valuetext={fmt(state?.t ?? 0)}
            />
            <span className="lt-time">{fmt(state?.t ?? 0)}</span>
            <label className="lt-echo" title={t("Temporal echoes")}>
              <Eye aria-hidden="true" />
              <input type="range" min={0} max={1} step={0.05} value={echo} onChange={(e) => { const v = Number(e.target.value); setEcho(v); engineRef.current?.setEchoOpacity(v); }} aria-label={t("Temporal echoes")} />
            </label>
            <button type="button" className="lt-ibtn" onClick={() => engineRef.current?.setJourney(!(state?.journey ?? false))} aria-pressed={state?.journey ?? false} aria-label={state?.journey ? t("Explore on foot") : t("Guided journey")} title={state?.journey ? t("Explore on foot") : t("Guided journey")} data-testid="lt-journey">
              {state?.journey ? <Footprints aria-hidden="true" /> : <Compass aria-hidden="true" />}
            </button>
            {m.hotspots.length > 0 && (
              <button type="button" className="lt-ibtn" onClick={nextHotspot} aria-label={t("Discover")} title={t("Discover")}>
                <Sparkles aria-hidden="true" />
              </button>
            )}
            <button type="button" className="lt-ibtn" onClick={() => engineRef.current?.resetView()} aria-label={t("Back to the start")} title={t("Back to the start")}>
              <RotateCcw aria-hidden="true" />
            </button>
            <button type="button" className="lt-ibtn" onClick={() => { if (voiceOn) { stopVoice(); setCaption(null); } setVoiceOn((v) => !v); }} aria-pressed={voiceOn} aria-label={voiceOn ? t("Silence the narration") : t("Hear the narration")} title={voiceOn ? t("Silence the narration") : t("Hear the narration")}>
              {voiceOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </button>
            {onAsk && (
              <button type="button" className="lt-ibtn" onClick={() => setAskOpen((x) => !x)} aria-pressed={askOpen} aria-label={t("Ask M.E")} title={t("Ask M.E")}>
                <MessageCircle aria-hidden="true" />
              </button>
            )}
          </footer>
        </>
      )}
    </div>
  );
}
