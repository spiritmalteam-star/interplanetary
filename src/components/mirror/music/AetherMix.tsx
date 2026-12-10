"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListMusic, Mic, Pause, Play, SkipBack, SkipForward, Sparkles, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { LC_DEFAULT_SHAPE, LC_DEFAULT_STUDIO, LC_MODES } from "@/lib/data/light-codes";
import { useMusicShelf, type ShelfJob } from "./shelf-client";
import {
  appendTracks,
  followJob,
  getMixState,
  playQueue,
  readMixLevels,
  seek,
  setMixRoomOpen,
  stopMix,
  toggle,
  next,
  prev,
  useMixPlayer,
  type MixTrack,
} from "@/lib/mirror/mix-player";

/* ------------------------------------------------------------------ */
/*  THE AETHER MIX — one simple way to bring aetheric music into being. */
/*  Speak (or type) what the song should be, choose a realm if you      */
/*  wish, choose melody / the Mirror's sung words / your own words, and */
/*  how many movements — then create. Each movement is saved the moment */
/*  it lands (the shelf is durable), plays by itself as it arrives, and */
/*  keeps playing while you walk the other realms (the dock).           */
/* ------------------------------------------------------------------ */

type Lyrics = "melody" | "mirror" | "mine";

interface Realm {
  id: string;
  name: string;
  kind: "star" | "realm";
  vocab: string;
}

const REALMS: Realm[] = [
  { id: "earth", name: "Earth", kind: "realm", vocab: "living earth, deep roots, wind, water and fire — warm, grounded, ancestral." },
  { id: "ocean", name: "Ocean", kind: "realm", vocab: "tides, whale-song depths, slow swells, liquid light." },
  { id: "forest", name: "Forest", kind: "realm", vocab: "canopy air, birdsong, moss-soft textures, green stillness." },
  { id: "crystal", name: "Crystal", kind: "realm", vocab: "glassy harmonics, resonant bowls, clear shimmering tones." },
  { id: "dream", name: "Dream", kind: "realm", vocab: "weightless drifting, half-remembered melodies, soft haze." },
  ...(LC_MODES.find((m) => m.id === "other-stars")?.civilizations ?? []).map((c) => ({ id: c.id, name: c.name, kind: "star" as const, vocab: c.vocabulary })),
];

const MOVEMENTS: { n: number; label: string }[] = [
  { n: 1, label: "One song" },
  { n: 3, label: "Three movements" },
  { n: 6, label: "Six · up to 30 min" },
];

const GLYPHS = ["✦", "☾", "✧", "❂", "◈", "✺", "☉", "❋"];

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

function readyTracks(job: ShelfJob): MixTrack[] {
  return job.tracks
    .filter((t) => t.status === "ready" && t.audioUrl)
    .sort((a, b) => a.index - b.index)
    .map((t) => ({ id: t.id, title: t.title ?? `Movement ${t.index + 1}`, url: t.audioUrl as string }));
}

/* ----------------------- the liquid that listens ---------------------- */

function MixLiquid({ accent }: { accent: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    let raf = 0;
    let W = 0;
    let H = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let smooth = { bass: 0, mid: 0, high: 0, all: 0 };
    const start = performance.now();
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || W === 0) return;
      const t = (now - start) / 1000;
      const lv = readMixLevels();
      const idle = 0.12 + 0.05 * Math.sin(t * 0.9);
      const k = 0.18;
      smooth = {
        bass: smooth.bass + ((lv.all > 0 ? lv.bass : idle * 0.6) - smooth.bass) * k,
        mid: smooth.mid + ((lv.all > 0 ? lv.mid : idle * 0.5) - smooth.mid) * k,
        high: smooth.high + ((lv.all > 0 ? lv.high : idle * 0.4) - smooth.high) * k,
        all: smooth.all + ((lv.all > 0 ? lv.all : idle) - smooth.all) * k,
      };
      g.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2;
      const base = Math.min(W, H) * 0.26;
      g.globalCompositeOperation = "lighter";
      /* three liquid rings — each a closed curve whose edge swells with a band of the music */
      const rings = [
        { r: 1.0, amp: smooth.bass, f: 3, sp: 0.5, a: 0.34 },
        { r: 1.35, amp: smooth.mid, f: 5, sp: -0.4, a: 0.22 },
        { r: 1.75, amp: smooth.high, f: 7, sp: 0.3, a: 0.14 },
      ];
      for (const ring of rings) {
        const rad = base * ring.r * (1 + smooth.all * 0.35);
        g.beginPath();
        const steps = 72;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const wob =
            Math.sin(a * ring.f + t * ring.sp * 2) * 0.5 +
            Math.sin(a * (ring.f + 2) - t * ring.sp * 1.3) * 0.5;
          const rr = rad * (1 + wob * (0.05 + ring.amp * 0.5));
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        const grad = g.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad * 1.3);
        grad.addColorStop(0, `${accent}00`);
        grad.addColorStop(0.7, `${accent}${Math.round(ring.a * 255).toString(16).padStart(2, "0")}`);
        grad.addColorStop(1, "#ffffff00");
        g.fillStyle = grad;
        g.fill();
        g.lineWidth = 1.4;
        g.strokeStyle = `rgba(255,248,235,${0.18 + ring.amp * 0.6})`;
        g.stroke();
      }
      /* the heart — a droplet that breathes with the low notes */
      const heart = base * (0.5 + smooth.bass * 0.5);
      const hg = g.createRadialGradient(cx - heart * 0.2, cy - heart * 0.25, heart * 0.1, cx, cy, heart);
      hg.addColorStop(0, "rgba(255,250,240,.85)");
      hg.addColorStop(0.45, `${accent}aa`);
      hg.addColorStop(1, `${accent}00`);
      g.fillStyle = hg;
      g.beginPath();
      g.arc(cx, cy, heart, 0, Math.PI * 2);
      g.fill();
      /* symbols that rise from the liquid and ride the music */
      g.globalCompositeOperation = "source-over";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const n = reduced ? 0 : GLYPHS.length;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * (0.12 + smooth.mid * 0.5) * (i % 2 ? 1 : -1);
        const rr = base * (1.9 + 0.35 * Math.sin(t * 0.7 + i * 1.7) + smooth.high * 0.9);
        const x = cx + Math.cos(a) * rr * 1.15;
        const y = cy + Math.sin(a) * rr * 0.8;
        const size = 14 + smooth.all * 26 + (i % 3) * 3;
        g.font = `${size}px serif`;
        g.fillStyle = `rgba(255,244,222,${0.18 + smooth.all * 0.55})`;
        g.fillText(GLYPHS[i], x, y);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [accent]);
  return <canvas ref={ref} className="am-liquid" aria-hidden="true" />;
}

/* ------------------------------- the room ------------------------------ */

export function AetherMixRoom() {
  const t = useT();
  const shelf = useMusicShelf();
  const player = useMixPlayer();
  const [text, setText] = useState("");
  const [lyrics, setLyrics] = useState<Lyrics>("melody");
  const [realm, setRealm] = useState<Realm | null>(null);
  const [movements, setMovements] = useState(1);
  const [menu, setMenu] = useState<"realm" | "playlist" | "now" | null>(null);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);
  const baseText = useRef("");
  const wantFollow = useRef(false);
  const canSpeak = useMemo(() => typeof window !== "undefined" && Boolean((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition), []);

  useEffect(() => {
    setMixRoomOpen(true);
    shelf.refreshShelf();
    return () => {
      setMixRoomOpen(false);
      recRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* a start that could not begin answers honestly (nothing was charged) */
  useEffect(() => {
    const f = shelf.failure;
    if (f && (f.status === 402 || f.code === "INSUFFICIENT_CREDITS")) setNote(t("There is not enough light for this mix — try fewer movements."));
  }, [shelf.failure, t]);

  /* the job we just began is the one the mix follows */
  useEffect(() => {
    if (wantFollow.current && shelf.activeJob) {
      followJob(shelf.activeJob.id);
      wantFollow.current = false;
    }
  }, [shelf.activeJob]);

  const rec = useCallback(() => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setNote(t("This browser cannot listen — type your song below."));
      return;
    }
    const r = new Ctor() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      start: () => void;
      stop: () => void;
      onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
      onend: (() => void) | null;
      onerror: (() => void) | null;
    };
    r.lang = navigator.language || "en-US";
    r.continuous = true;
    r.interimResults = true;
    baseText.current = text ? `${text.trim()} ` : "";
    r.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(`${baseText.current}${s}`.slice(0, 600));
    };
    r.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    r.onerror = () => {
      setListening(false);
      setNote(t("The microphone is closed — type your song below."));
    };
    recRef.current = r;
    setNote(null);
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
    }
  }, [listening, text, t]);

  const create = useCallback(async () => {
    const words = text.trim();
    if (!words || shelf.busy) return;
    recRef.current?.stop();
    setNote(null);
    const lang = (navigator.language || "en").slice(0, 2);
    const vocab = realm?.kind === "realm" ? ` Realm of ${realm.name}: ${realm.vocab}` : "";
    const sung = lyrics !== "melody";
    wantFollow.current = true;
    const res = await shelf.start({
      count: movements,
      mode: realm?.kind === "star" ? "other-stars" : "light-transmission",
      intention: `${lyrics === "mine" ? "A song of my own words. " : ""}${words.slice(0, 380)}${vocab}`.slice(0, 590),
      civilization: realm?.kind === "star" ? realm.id : null,
      shape: {
        ...LC_DEFAULT_SHAPE,
        voice: sung ? "Female" : "None",
        vocalLanguage: sung ? "My language" : "Wordless",
        lyricsMode: lyrics === "mine" ? "USER WRITES" : lyrics === "mirror" ? "MIRROR WRITES" : "NO LYRICS",
      },
      studio: { ...LC_DEFAULT_STUDIO, duration: "5+ minutes" },
      userLyrics: lyrics === "mine" ? words : null,
      instrumental: !sung,
      language: lang,
    });
    if (res === "fallback") {
      wantFollow.current = false;
      setNote((n) => n ?? t("The sound engine is resting. Try again in a moment."));
    } else {
      setNote(t("Your mix is being woven — it will begin to play as the first movement lands."));
    }
  }, [text, shelf, realm, lyrics, movements, t]);

  const jobsReady = shelf.jobs.filter((j) => j.tracks.some((x) => x.status === "ready"));
  const weaving = shelf.activeJob && shelf.activeJob.pendingCount > 0 ? shelf.activeJob : null;
  const showBar = Boolean(weaving || player.current);
  const nowJob = shelf.activeJob ?? shelf.jobs[0] ?? null;
  const accent = "#c9a8ff";
  const pct = player.duration > 0 ? (player.time / player.duration) * 100 : 0;

  return (
    <div className="am-root" data-testid="aether-mix">
      <div className="am-stage">
        <MixLiquid accent={accent} />
        {showBar ? (
          /* once a mix is weaving or playing, the heart of the room is the MUSIC BAR: it opens the generation, play, pause and the rest */
          <button type="button" className="am-rec am-barorb" onClick={() => setMenu(menu === "now" ? null : "now")} aria-expanded={menu === "now"} aria-label={t("Open your mix")} data-testid="am-bar">
            <span className="am-eq" data-playing={player.playing ? "true" : undefined} aria-hidden="true"><i /><i /><i /><i /><i /></span>
          </button>
        ) : (
          <button
            type="button"
            className="am-rec"
            data-listening={listening ? "true" : undefined}
            onClick={rec}
            aria-pressed={listening}
            aria-label={listening ? t("Stop listening") : t("Describe your song with your voice")}
            data-testid="am-rec"
          >
            <Mic className="h-7 w-7" aria-hidden="true" />
          </button>
        )}
        <p className="am-hint" aria-live="polite">
          {listening ? t("Listening… tap to rest") : weaving ? t("Weaving your mix… tap the bar to follow it") : player.current ? player.current.title : t("Tell me the song you wish to hear")}
        </p>
      </div>

      <div className="am-compose">
        <div className="am-chips" role="group" aria-label={t("Shape of the song")}>
          <button type="button" className="am-chip" aria-expanded={menu === "realm"} onClick={() => setMenu(menu === "realm" ? null : "realm")} data-testid="am-realm">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {realm ? t(realm.name) : t("Realm")}
          </button>
          {(["melody", "mirror", "mine"] as Lyrics[]).map((l) => (
            <button key={l} type="button" className="am-chip" aria-pressed={lyrics === l} onClick={() => setLyrics(l)} data-testid={`am-lyrics-${l}`}>
              {l === "melody" ? t("Melody") : l === "mirror" ? t("Mirror's words, sung") : t("My words, sung")}
            </button>
          ))}
          <button type="button" className="am-chip" aria-expanded={menu === "playlist"} onClick={() => { setMenu(menu === "playlist" ? null : "playlist"); shelf.refreshShelf(); }} data-testid="am-playlist">
            <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
            {t("Playlist")}
          </button>
        </div>
        <div className="am-chips" role="group" aria-label={t("Length")}>
          {MOVEMENTS.map((m) => (
            <button key={m.n} type="button" className="am-chip am-chip--soft" aria-pressed={movements === m.n} onClick={() => setMovements(m.n)}>
              {t(m.label)}
            </button>
          ))}
        </div>
        <form className="am-input" onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <button type="button" className="am-mic" data-listening={listening ? "true" : undefined} onClick={rec} aria-pressed={listening} aria-label={listening ? t("Stop listening") : t("Describe your song with your voice")} data-testid="am-mic">
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 600))}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void create(); } }}
            rows={1}
            placeholder={lyrics === "mine" ? t("Write the words you want sung…") : t("Or type — a feeling, a place, a story for the music…")}
            aria-label={t("Describe your song")}
            data-testid="am-input"
          />
          <button type="submit" className="am-create" disabled={!text.trim() || shelf.busy} data-testid="am-create">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {t("Create")}
          </button>
        </form>
        {(note || shelf.error) && <p className="am-note" role="status">{note ?? shelf.error}</p>}
        {!canSpeak && !note && <p className="am-note am-note--quiet">{t("Voice needs a browser that can listen; typing always works.")}</p>}
      </div>

      {menu === "now" && (
        <div className="am-sheet" role="dialog" aria-label={t("Your mix")} data-testid="am-now-sheet">
          <header><h3>{player.current ? player.current.title : t("Your mix")}</h3><button type="button" className="am-icon" onClick={() => setMenu(null)} aria-label={t("Close")}><X className="h-4 w-4" aria-hidden="true" /></button></header>
          {player.current && (
            <div className="am-now">
              <button type="button" className="am-icon" onClick={prev} aria-label={t("Previous")}><SkipBack className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className="am-icon am-icon--main" onClick={toggle} aria-label={player.playing ? t("Pause") : t("Play")} data-testid="am-toggle">
                {player.playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
              </button>
              <button type="button" className="am-icon" onClick={() => next()} aria-label={t("Next")}><SkipForward className="h-4 w-4" aria-hidden="true" /></button>
              <div className="am-track">
                <button type="button" className="am-bar" aria-label={t("Seek")} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); }}>
                  <span style={{ width: `${pct}%` }} />
                </button>
              </div>
              <span className="am-time">{fmt(player.time)} / {fmt(player.duration)}</span>
            </div>
          )}
          {nowJob && (
            <ul className="am-weave" aria-label={t("The weaving")}>
              {[...nowJob.tracks].sort((a, b) => a.index - b.index).map((tr) => (
                <li key={tr.id} data-state={tr.status}>
                  <span>{tr.title ?? `${t("Movement")} ${tr.index + 1}`}</span>
                  <small>{tr.status === "ready" ? t("Woven") : tr.status === "failed" ? t("Resting") : t("Weaving…")}</small>
                </li>
              ))}
            </ul>
          )}
          {nowJob && nowJob.tracks.some((x) => x.status === "failed") && (
            <button type="button" className="am-create" onClick={() => shelf.resume(nowJob.id)}>{t("Try the resting movements again")}</button>
          )}
          {!player.current && weaving && <p className="am-note">{t("The first movement is being woven — it can take a minute or two. It will begin by itself.")}</p>}
        </div>
      )}

      {menu === "realm" && (
        <div className="am-sheet" role="dialog" aria-label={t("Choose a realm")}>
          <header><h3>{t("Which realm or planet?")}</h3><button type="button" className="am-icon" onClick={() => setMenu(null)} aria-label={t("Close")}><X className="h-4 w-4" aria-hidden="true" /></button></header>
          <div className="am-grid">
            <button type="button" className="am-chip" aria-pressed={realm === null} onClick={() => { setRealm(null); setMenu(null); }}>{t("Anywhere")}</button>
            {REALMS.map((r) => (
              <button key={r.id} type="button" className="am-chip" aria-pressed={realm?.id === r.id} onClick={() => { setRealm(r); setMenu(null); }}>{t(r.name)}</button>
            ))}
          </div>
        </div>
      )}

      {menu === "playlist" && (
        <div className="am-sheet" role="dialog" aria-label={t("Your creations")} data-testid="am-sheet">
          <header><h3>{t("Your creations")}</h3><button type="button" className="am-icon" onClick={() => setMenu(null)} aria-label={t("Close")}><X className="h-4 w-4" aria-hidden="true" /></button></header>
          {jobsReady.length === 0 && <p className="am-note">{t("Nothing yet — your first mix will wait here.")}</p>}
          <ul className="am-list">
            {jobsReady.map((job) => {
              const tracks = readyTracks(job);
              return (
                <li key={job.id}>
                  <button type="button" className="am-all" onClick={() => { followJob(job.pendingCount > 0 ? job.id : null); playQueue(tracks, 0); setMenu(null); }}>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>{job.intention.slice(0, 60) || t("Aether mix")}</span>
                    <small>{tracks.length}{job.pendingCount > 0 ? ` +${job.pendingCount}` : ""}</small>
                  </button>
                  <ol>
                    {tracks.map((tr, i) => (
                      <li key={tr.id}><button type="button" onClick={() => { playQueue(tracks, i); setMenu(null); }}>{tr.title}</button></li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* --------------------------------- the dock ----------------------------- */

/** Always standing while the landing stands: it feeds the mix the songs that land (even when the visitor is in another realm) and shows
    a small indicator with a pause hand whenever the mix is playing outside its own room. */
export function AetherMixDock() {
  const t = useT();
  const shelf = useMusicShelf();
  const player = useMixPlayer();
  /* the followed job's landed songs join the queue — the first one begins by itself */
  useEffect(() => {
    const id = player.followJobId;
    if (!id) return;
    const job = shelf.jobs.find((j) => j.id === id) ?? (shelf.activeJob?.id === id ? shelf.activeJob : null);
    if (!job) return;
    const tracks = readyTracks(job);
    if (tracks.length === 0) return;
    if (getMixState().queue.length === 0) playQueue(tracks, 0);
    else appendTracks(tracks);
    if (job.pendingCount === 0) followJob(null);
  }, [shelf.jobs, shelf.activeJob, player.followJobId]);
  if (!player.current || player.roomOpen) return null;
  return (
    <div className="am-dock" data-testid="am-dock" role="group" aria-label={t("Aether Mix")}>
      <span className="am-dock__dot" data-playing={player.playing ? "true" : undefined} aria-hidden="true" />
      <span className="am-dock__title">{player.current.title}</span>
      <button type="button" className="am-icon" onClick={toggle} aria-label={player.playing ? t("Pause") : t("Play")} data-testid="am-dock-toggle">
        {player.playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button type="button" className="am-icon" onClick={stopMix} aria-label={t("Close the mix")}><X className="h-4 w-4" aria-hidden="true" /></button>
    </div>
  );
}

export default AetherMixRoom;
