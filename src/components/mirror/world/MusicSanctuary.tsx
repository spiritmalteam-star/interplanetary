"use client";

/* THE HARP'S SANCTUARY — a quiet tray of reflective sound. The 64 intentions and the imaginative sound worlds are the chamber's own catalog; the
   sound itself is made by the existing Aether engine (the same durable job, the same per-track charge, the same vault-served audio).
   Nothing plays until the visitor presses Play; nothing is generated until the visitor confirms the price. Creative and reflective listening —
   never treatment, never contact. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Square, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { useMusicShelf, type ShelfTrack } from "../music/shelf-client";
import catalog from "@/lib/data/reflect-music.json";

type Intention = { id: string; group: string; label: string };
type SoundWorld = { id: string; label: string; description: string; classification: string };

const INTENTIONS = catalog.intentions as Intention[];
const WORLDS = catalog.soundWorlds as SoundWorld[];

export default function MusicSanctuary({ onClose }: { onClose: () => void }) {
  const t = useT();
  const language = useMirror((s) => s.language);
  const shelf = useMusicShelf();
  const groups = useMemo(() => {
    const map = new Map<string, Intention[]>();
    for (const i of INTENTIONS) map.set(i.group, [...(map.get(i.group) ?? []), i]);
    return [...map.entries()];
  }, []);
  const [intentionId, setIntentionId] = useState(INTENTIONS[0].id);
  const [worldId, setWorldId] = useState("earth");
  const [hz, setHz] = useState<number | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [priceErr, setPriceErr] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [volume, setVolume] = useState<number>(catalog.defaultVolume);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  /* the price is read first — the sanctuary names it before it asks anything of the engine */
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/music/quote", { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { perTrack?: number }) => (typeof d.perTrack === "number" ? setPrice(d.perTrack) : setPriceErr(true)))
      .catch(() => !ac.signal.aborted && setPriceErr(true));
    return () => ac.abort();
  }, []);

  /* the sound stops with the tray: nothing keeps playing unseen */
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      if (confirming) setConfirming(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [confirming, onClose]);

  const intention = INTENTIONS.find((i) => i.id === intentionId) ?? INTENTIONS[0];
  const world = WORLDS.find((w) => w.id === worldId) ?? WORLDS[0];

  const compose = async () => {
    setConfirming(false);
    const tuning = hz ? ` An optional audible tuning around ${hz} Hz as a musical setting.` : "";
    const direction = `A calm, reflective instrumental piece for the intention "${intention.label}". Sound world: ${world.label} — ${world.description} (an imaginative creative theme).${tuning}`;
    await shelf.start({
      count: 1,
      mode: "light-transmission",
      intention: direction,
      civilization: worldId === "earth" ? null : world.label,
      shape: {},
      studio: {},
      userLyrics: null,
      instrumental: true,
      language,
    });
  };

  /* the shelf lets go of its active job the moment it lands — the finished piece must stay in view, so this surface remembers the
     job it began and reads it back from the shelf's own list */
  const [jobId, setJobId] = useState<string | null>(null);
  useEffect(() => {
    if (shelf.activeJob?.id && shelf.activeJob.id !== jobId) setJobId(shelf.activeJob.id);
  }, [shelf.activeJob, jobId]);
  const job = (jobId ? shelf.jobs.find((j) => j.id === jobId) : null) ?? shelf.activeJob;
  const tracks: ShelfTrack[] = job?.tracks ?? [];
  const ready = tracks.filter((x) => x.status === "ready" && x.audioUrl);

  const play = (track: ShelfTrack) => {
    if (!track.audioUrl) return;
    if (audioRef.current && playingId === track.id) {
      void audioRef.current.play();
      return;
    }
    audioRef.current?.pause();
    const el = new Audio(track.audioUrl);
    el.volume = volume;
    el.onended = () => { setPlayingId(null); setPlaying(false); };
    el.onplay = () => setPlaying(true);
    el.onpause = () => setPlaying(false);
    audioRef.current = el;
    setPlayingId(track.id);
    void el.play().catch(() => setPlayingId(null));
  };
  const pause = () => audioRef.current?.pause();
  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingId(null);
    setPlaying(false);
  };

  return (
    <section className="rc-tray" role="dialog" aria-label={t("The harp's sanctuary")} data-testid="rc-sanctuary">
      <header className="rc-tray-head">
        <h2>{t("The harp's sanctuary")}</h2>
        <button type="button" className="rc-icon" onClick={onClose} aria-label={t("Close the sanctuary")} data-testid="rc-sanctuary-close">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      <div className="rc-tray-body nice-scroll">
        <p className="rc-note">{t(catalog.notice)}</p>

        <label className="rc-field">
          <span>{t("Intention")}</span>
          <select value={intentionId} onChange={(e) => setIntentionId(e.target.value)} data-testid="rc-intention">
            {groups.map(([g, items]) => (
              <optgroup key={g} label={t(g)}>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{t(i.label)}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <fieldset className="rc-field rc-worlds">
          <legend>{t("Sound world")}</legend>
          {WORLDS.map((w) => (
            <label key={w.id} className="rc-radio">
              <input type="radio" name="rc-world" checked={worldId === w.id} onChange={() => setWorldId(w.id)} />
              <span><b>{t(w.label)}</b> — {t(w.description)}</span>
            </label>
          ))}
          <p className="rc-note">{t("Sound worlds are imaginative creative themes, not real civilizations or communications.")}</p>
        </fieldset>

        <label className="rc-field">
          <span>{t("Optional audible tuning")}</span>
          <select value={hz ?? ""} onChange={(e) => setHz(e.target.value ? Number(e.target.value) : null)} data-testid="rc-hz">
            <option value="">{t("None")}</option>
            {catalog.tuningOptionsHz.map((h) => (
              <option key={h} value={h}>{h} Hz</option>
            ))}
          </select>
          <small>{t("A musical setting only — not a proven healing frequency.")}</small>
        </label>

        <div className="rc-price" aria-live="polite">
          {price !== null ? (
            <p>{t("One new track costs")} <b>{price}</b> {t("lights. Nothing is charged until you confirm. Length is the engine's standard.")}</p>
          ) : priceErr ? (
            <p>{t("The price could not be read right now, so nothing can be composed.")}</p>
          ) : (
            <p>{t("Reading the price…")}</p>
          )}
        </div>

        {!confirming ? (
          <button type="button" className="rc-btn rc-btn-main" disabled={price === null || shelf.busy} onClick={() => setConfirming(true)} data-testid="rc-compose">
            {shelf.busy ? t("The harp is composing…") : t("Compose this sound")}
          </button>
        ) : (
          <div className="rc-confirm" role="group" aria-label={t("Confirm the price")}>
            <p>{t("Spend")} <b>{price}</b> {t("lights to compose")} “{t(intention.label)}” — {t(world.label)}{hz ? `, ${hz} Hz` : ""}?</p>
            <div className="rc-row">
              <button type="button" className="rc-btn rc-btn-main" onClick={() => void compose()} data-testid="rc-confirm">{t("Confirm and compose")}</button>
              <button type="button" className="rc-btn" onClick={() => setConfirming(false)}>{t("Not now")}</button>
            </div>
          </div>
        )}

        {shelf.failure ? (
          <p className="rc-error" role="alert" data-testid="rc-harp-failure">
            {shelf.failure.status === 402 || shelf.failure.code === "credits"
              ? `${t("Not enough lights for this piece")}${typeof shelf.failure.required === "number" ? ` — ${t("it needs")} ${shelf.failure.required}, ${t("you have")} ${shelf.failure.current ?? 0}` : ""}. ${t("Nothing was charged.")}`
              : shelf.failure.code === "shelf_unavailable"
                ? t("Composing needs your own shelf to keep the music: sign in, then try again. Nothing was charged.")
                : shelf.failure.code === "nokey" || shelf.failure.status === 501
                  ? t("The sound engine is not connected yet. Nothing was charged.")
                  : shelf.failure.status === 429
                    ? t("The engine needs a breath. Try again in a moment. Nothing was charged.")
                    : t("The music could not begin just now. Nothing was charged — you can try again.")}
          </p>
        ) : (
          shelf.error && <p className="rc-error" role="alert">{shelf.error}</p>
        )}
        {job && (
          <p className="rc-note" aria-live="polite" data-testid="rc-job">
            {t("Job")} {job.id.slice(0, 8)} · {job.pendingCount > 0 ? t("composing") : job.readyCount > 0 ? t("ready") : t(job.status)}
          </p>
        )}

        {ready.length > 0 && (
          <div className="rc-player" role="group" aria-label={t("Player")}>
            {ready.map((track) => (
              <div key={track.id} className="rc-row">
                <span className="rc-track">{track.title ?? `${t("Take")} ${track.index + 1}`}</span>
                {playingId === track.id && playing ? (
                  <button type="button" className="rc-icon" onClick={pause} aria-label={t("Pause")}><Pause className="size-5" aria-hidden="true" /></button>
                ) : (
                  <button type="button" className="rc-icon" onClick={() => play(track)} aria-label={t("Play")} data-testid="rc-play"><Play className="size-5" aria-hidden="true" /></button>
                )}
                <button type="button" className="rc-icon" onClick={stop} aria-label={t("Stop")}><Square className="size-5" aria-hidden="true" /></button>
              </div>
            ))}
            <label className="rc-field rc-vol">
              <span>{t("Music volume")}</span>
              <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
