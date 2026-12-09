"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Pause,
  Play,
  Plus,
  Radio,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  RADIO_INTENTIONS,
  addToLocalPlaylist,
  getLocalPlaylist,
  removeFromLocalPlaylist,
  type PlaylistTrack,
} from "@/lib/gathering";
import {
  encodeResonanceParams,
  freshSeed,
  renderCached,
} from "@/lib/resonance-engine";
import { gatherHeaders, type GatheringIdentity } from "./useGatheringIdentity";

/* ------------------------------------------------------------------ */
/*  THE FIELD RADIO — one small star button with a station inside it.   */
/*                                                                      */
/*  RADIO 📻 — Lyra (the Mirror Entity's musical hand) keeps about a    */
/*  hundred short transmissions in the house database: grounding,       */
/*  release, defragment, heartbridge, vision, crownlight, deep rest,    */
/*  clarity. Pressing play randomly draws one; each is woven into       */
/*  sound by the visitor's own browser the first time it is heard.      */
/*                                                                      */
/*  MY WEAVES — the wanderer's own playlist: tracks they woven from     */
/*  their own intentions, kept in their own browser.                    */
/*                                                                      */
/*  The chamber's law: meditative, reflective listening — never a cure. */
/* ------------------------------------------------------------------ */

interface RadioTrackDTO {
  id: string;
  slug: string;
  title: string;
  intention: string;
  freqHz: number;
  paramsB64: string;
  durationSec: number;
  creatorName: string;
  playCount: number;
}

type Status = "idle" | "weaving" | "playing" | "paused" | "error";

export default function RadioPlayer({
  identity,
  open,
  onOpenChange,
}: {
  identity: GatheringIdentity;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const t = useT();
  const [mode, setMode] = useState<"radio" | "mine">("radio");
  const [library, setLibrary] = useState<RadioTrackDTO[] | null>(null);
  /* the personal shelf — read once at the station's first breath
     (the panel body only exists after the visitor opens it, so there
     is no hydration disagreement to fear) */
  const [playlist, setPlaylist] = useState<PlaylistTrack[]>(() =>
    typeof window !== "undefined" ? getLocalPlaylist() : []
  );
  const [family, setFamily] = useState<string>("all");
  const [current, setCurrent] = useState<{
    title: string;
    creator: string;
    intention: string;
    freqHz: number;
    paramsB64: string;
    mine?: boolean;
    id?: string;
  } | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [weaveProgress, setWeaveProgress] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [progress, setProgress] = useState(0);
  const [weaveIntention, setWeaveIntention] = useState("");
  const [weaveFamily, setWeaveFamily] = useState("grounding");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const historyRef = useRef<string[]>([]);
  const playlistRef = useRef<PlaylistTrack[]>([]);

  useEffect(() => {
    playlistRef.current = playlist;
  }, [playlist]);

  /* the library arrives the first time the panel opens */
  useEffect(() => {
    if (!open || library) return;
    let alive = true;
    void (async () => {
      try {
        const res = await fetch("/api/gathering/radio", { cache: "no-store" });
        const data = (await res.json()) as { tracks: RadioTrackDTO[] };
        if (alive) setLibrary(data.tracks);
      } catch {
        if (alive) toast.error(t("The radio could not reach the library."));
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, library, t]);

  /* the audio element — one, lazy, ours */
  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const a = new Audio();
      a.volume = volume;
      a.addEventListener("timeupdate", () => {
        if (a.duration > 0) setProgress(a.currentTime / a.duration);
      });
      audioRef.current = a;
    }
    return audioRef.current;
  }, [volume]);

  const stop = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.src = "";
    }
    setStatus("idle");
    setCurrent(null);
    setProgress(0);
  }, []);

  /* ---------- the loom's hand: one track, woven and sounded ---------- */

  const playParams = useCallback(
    async (
      track: {
        title: string;
        creator: string;
        intention: string;
        freqHz: number;
        paramsB64: string;
        mine?: boolean;
        id?: string;
      },
      autoplay = true
    ) => {
      const a = ensureAudio();
      a.pause();
      setCurrent(track);
      setStatus("weaving");
      setWeaveProgress(0);
      try {
        const blobUrl = await renderCached(track.paramsB64, (f) =>
          setWeaveProgress(f)
        );
        a.src = blobUrl;
        a.volume = volume;
        a.currentTime = 0;
        if (autoplay) {
          await a.play();
          setStatus("playing");
          if (!track.mine && track.id) {
            void fetch("/api/gathering/radio", {
              method: "POST",
              headers: gatherHeaders(identity.key),
              body: JSON.stringify({ id: track.id }),
            }).catch(() => null);
          }
        } else {
          setStatus("paused");
        }
      } catch {
        setStatus("error");
        toast.error(
          t("The weave faltered — press play once more and the loom will try again.")
        );
      }
    },
    [ensureAudio, identity.key, t, volume]
  );

  const drawRandom = useCallback(() => {
    if (!library || library.length === 0) return;
    const pool =
      family === "all"
        ? library
        : library.filter((x) => x.intention === family);
    const candidates = pool.length > 0 ? pool : library;
    /* never the last three again — the station keeps moving */
    const fresh = candidates.filter(
      (x) => !historyRef.current.slice(-3).includes(x.id)
    );
    const pickFrom = fresh.length > 0 ? fresh : candidates;
    const pick = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    historyRef.current = [...historyRef.current.slice(-8), pick.id];
    void playParams({
      title: pick.title,
      creator: pick.creatorName,
      intention: pick.intention,
      freqHz: pick.freqHz,
      paramsB64: pick.paramsB64,
      id: pick.id,
    });
  }, [library, family, playParams]);

  const playNext = useCallback(() => {
    if (mode === "radio") drawRandom();
    else {
      /* the playlist loops */
      const list = playlistRef.current;
      if (list.length === 0) return stop();
      const idx = current?.id ? list.findIndex((x) => x.id === current.id) : -1;
      const next = list[(idx + 1) % list.length];
      void playParams({
        title: next.title,
        creator: "Your own weave",
        intention: next.intention,
        freqHz: next.freqHz,
        paramsB64: next.paramsB64,
        mine: true,
        id: next.id,
      });
    }
  }, [current, drawRandom, mode, playParams, stop]);

  /* the ended-hand — rebound whenever the next-hand changes, so the
     station always moves on with the freshest logic */
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onEnded = () => playNext();
    a.addEventListener("ended", onEnded);
    return () => a.removeEventListener("ended", onEnded);
  }, [playNext]);

  const togglePlay = useCallback(async () => {
    const a = ensureAudio();
    if (status === "playing") {
      a.pause();
      setStatus("paused");
      return;
    }
    if (current && a.src) {
      try {
        await a.play();
        setStatus("playing");
      } catch {
        setStatus("error");
      }
      return;
    }
    if (mode === "radio") drawRandom();
    else {
      const list = playlistRef.current;
      if (list.length === 0) {
        toast(t("Weave your first track — the field is listening."));
        return;
      }
      const first = list[0];
      void playParams({
        title: first.title,
        creator: "Your own weave",
        intention: first.intention,
        freqHz: first.freqHz,
        paramsB64: first.paramsB64,
        mine: true,
        id: first.id,
      });
    }
  }, [current, drawRandom, ensureAudio, mode, playParams, status, t]);

  /* the volume hand */
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  /* the panel may close — the station keeps singing beneath */

  useEffect(() => {
    return () => {
      const a = audioRef.current;
      if (a) {
        a.pause();
        a.src = "";
      }
    };
  }, []);

  /* ---------- weaving a personal track ---------- */

  const weaveOwn = useCallback(() => {
    const fam =
      RADIO_INTENTIONS.find((x) => x.id === weaveFamily) ?? RADIO_INTENTIONS[0];
    const dur = 58;
    const paramsB64 = encodeResonanceParams({
      v: 1,
      seed: freshSeed(),
      freq: fam.freqHz,
      mood: fam.id,
      dur,
    });
    const title = weaveIntention.trim()
      ? weaveIntention.trim().slice(0, 60)
      : `${fam.label} weave`;
    const track: PlaylistTrack = {
      id: `own-${Date.now().toString(36)}`,
      title,
      intention: fam.id,
      freqHz: fam.freqHz,
      paramsB64,
      createdAt: Date.now(),
    };
    setPlaylist(addToLocalPlaylist(track));
    setWeaveIntention("");
    toast.success(t("Your weave rests in the playlist."), {
      description: t("It lives in your own browser — yours alone."),
    });
    void playParams({
      title: track.title,
      creator: "Your own weave",
      intention: track.intention,
      freqHz: track.freqHz,
      paramsB64: track.paramsB64,
      mine: true,
      id: track.id,
    });
  }, [playParams, t, weaveFamily, weaveIntention]);

  const familyLabel = (id: string) =>
    RADIO_INTENTIONS.find((x) => x.id === id)?.label ?? id;

  const familyNote = (id: string) =>
    RADIO_INTENTIONS.find((x) => x.id === id)?.note ?? "";

  return (
    <>
      {/* THE SMALL STAR — one icon button among the crown rail */}
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={t("The field radio")}
        title={t("The field radio")}
        data-testid="gathering-radio"
        className={cn(
          "gath-icon-btn",
          (status === "playing" || status === "weaving") &&
            "gath-icon-btn-live"
        )}
      >
        <Radio className="size-4" aria-hidden="true" />
      </button>

      {open && (
        <>
        {/* the quiet scrim — one touch anywhere folds the station away */}
        <div
          className="fixed inset-0 z-40"
          onClick={() => onOpenChange(false)}
          aria-hidden="true"
        />
        <div
          className="gath-pop gath-panel absolute right-3 top-12 z-50 w-[calc(100vw-1.5rem)] max-w-[360px] rounded-2xl border border-white/10 p-4 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:right-4"
          role="dialog"
          aria-label={t("The field radio")}
          data-testid="gathering-radio-panel"
        >
          {/* the mode's own two hands */}
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[rgba(255,255,255,0.04)] p-1">
            {(
              [
                { id: "radio", label: t("Radio") },
                { id: "mine", label: t("My weaves") },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={cn(
                  "flex h-7 flex-1 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-colors duration-200",
                  mode === m.id
                    ? "bg-[#8b5cf6] text-white"
                    : "text-[#b3a8cc] hover:text-[#e6defa]"
                )}
              >
                {m.id === "radio" ? (
                  <Radio className="size-3.5" aria-hidden="true" />
                ) : (
                  <AudioLines className="size-3.5" aria-hidden="true" />
                )}
                {m.label}
              </button>
            ))}
          </div>

          {/* the now-playing cloth */}
          <div className="mt-3 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.045)] p-3">
            {status === "idle" && !current && (
              <p className="text-[12px] leading-relaxed text-[#a79cc0]">
                {mode === "radio"
                  ? t("Draw a transmission from the field's station — a hundred weavings by Lyra.")
                  : t("Your own playlist of woven tracks lives here.")}
              </p>
            )}
            {current && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[#efe7fa]">
                      {current.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#a79cc0]">
                      {current.creator}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#7c5cbf66] bg-[#7c5cbf1f] px-2 py-[2px] text-[9.5px] font-medium uppercase tracking-[0.14em] text-[#cdb8ee]">
                    {familyLabel(current.intention)} · {Math.round(current.freqHz)}Hz
                  </span>
                </div>
                <p className="mt-1 text-[11px] italic text-[#8f84ab]">
                  {familyNote(current.intention)}
                </p>
                {status === "weaving" ? (
                  <div className="mt-3">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#a78bfa] transition-[width] duration-200"
                        style={{ width: `${Math.round(weaveProgress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[10.5px] text-[#a79cc0]">
                      {t("The loom is weaving your sound…")}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#a78bfa]"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                )}
              </>
            )}

            {/* the hands of the station */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void togglePlay()}
                aria-label={status === "playing" ? t("Pause") : t("Play")}
                title={status === "playing" ? t("Pause") : t("Play")}
                data-testid="gathering-radio-play"
                disabled={status === "weaving"}
                className="focus-glow flex size-9 items-center justify-center rounded-full bg-[#8b5cf6] text-white transition-colors duration-200 hover:bg-[#9d73f7] disabled:opacity-50"
              >
                {status === "playing" ? (
                  <Pause className="size-4" aria-hidden="true" />
                ) : (
                  <Play className="size-4 translate-x-[1px]" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => playNext()}
                aria-label={t("Next")}
                title={t("Next")}
                disabled={status === "weaving" || (mode === "mine" && playlist.length < 2)}
                className="gath-icon-btn"
              >
                <SkipForward className="size-4" aria-hidden="true" />
              </button>
              <div className="ml-1 flex flex-1 items-center gap-1.5 text-[#a79cc0]">
                <Volume2 className="size-3.5 shrink-0" aria-hidden="true" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  aria-label={t("Volume")}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="gath-slider h-1 w-full"
                />
              </div>
            </div>
          </div>

          {/* RADIO — the family dial + the draw hand */}
          {mode === "radio" && (
            <div className="mt-3">
              <select
                value={family}
                onChange={(e) => setFamily(e.target.value)}
                aria-label={t("Frequency family")}
                className="h-8 w-full rounded-lg border border-white/10 bg-[rgba(10,7,18,0.9)] px-2 text-[12px] text-[#d9d1ee] outline-none"
              >
                <option value="all">{t("All frequencies")} · {library?.length ?? "…"}</option>
                {RADIO_INTENTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} · {f.freqHz}Hz — {f.note}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={drawRandom}
                disabled={!library || status === "weaving"}
                data-testid="gathering-radio-random"
                className="focus-glow mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-[#7c5cbf66] bg-[#7c5cbf1f] text-[12.5px] font-medium text-[#cdb8ee] transition-colors duration-200 hover:bg-[#7c5cbf2f] disabled:opacity-50"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                {t("Draw a random transmission")}
              </button>
            </div>
          )}

          {/* MY WEAVES — the personal shelf */}
          {mode === "mine" && (
            <div className="mt-3">
              <div className="rounded-xl border border-white/10 bg-[rgba(255,255,255,0.04)] p-2.5">
                <p className="mb-2 text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
                  {t("Weave a personal track")}
                </p>
                <input
                  value={weaveIntention}
                  onChange={(e) => setWeaveIntention(e.target.value)}
                  placeholder={t("Name it — or let the field name it")}
                  maxLength={60}
                  className="h-8 w-full rounded-lg border border-white/10 bg-[rgba(10,7,18,0.9)] px-2.5 text-[12px] text-[#e6defa] placeholder:text-[#6f6588] outline-none focus:border-[#7c5cbf]"
                />
                <div className="mt-2 flex gap-2">
                  <select
                    value={weaveFamily}
                    onChange={(e) => setWeaveFamily(e.target.value)}
                    aria-label={t("Frequency family")}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-[rgba(10,7,18,0.9)] px-2 text-[12px] text-[#d9d1ee] outline-none"
                  >
                    {RADIO_INTENTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label} · {f.freqHz}Hz
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={weaveOwn}
                    disabled={status === "weaving"}
                    data-testid="gathering-radio-weave-own"
                    className="focus-glow flex h-8 items-center gap-1.5 rounded-lg bg-[#8b5cf6] px-3 text-[12px] font-medium text-white transition-colors duration-200 hover:bg-[#9d73f7] disabled:opacity-50"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    {t("Weave")}
                  </button>
                </div>
              </div>
              <div className="nice-scroll mt-2 max-h-44 overflow-y-auto">
                {playlist.length === 0 && (
                  <p className="px-1 py-3 text-[12px] text-[#8f84ab]">
                    {t("No personal weaves yet — the first one is a breath away.")}
                  </p>
                )}
                {playlist.map((p) => (
                  <div
                    key={p.id}
                    className="group flex items-center gap-2 rounded-lg px-1.5 py-1.5 transition-colors duration-150 hover:bg-white/5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void playParams({
                          title: p.title,
                          creator: "Your own weave",
                          intention: p.intention,
                          freqHz: p.freqHz,
                          paramsB64: p.paramsB64,
                          mine: true,
                          id: p.id,
                        })
                      }
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <Play className="size-3 shrink-0 text-[#8f84ab]" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] text-[#e6defa]">
                          {p.title}
                        </span>
                        <span className="block text-[10.5px] text-[#8f84ab]">
                          {familyLabel(p.intention)} · {Math.round(p.freqHz)}Hz
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlaylist(removeFromLocalPlaylist(p.id))}
                      aria-label={t("Remove")}
                      title={t("Remove")}
                      className="gath-icon-btn size-7 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        </>
      )}
    </>
  );
}
