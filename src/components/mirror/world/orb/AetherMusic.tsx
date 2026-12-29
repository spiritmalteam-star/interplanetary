"use client";

/* THE AETHER'S MUSIC (founder, 2026-12-13)
   · Player — a real "now playing" dock above the Aether's chat (only there — founder, 2026-12-13), and the house player that
     "Music" in the hall's settings opens (Player hall): the disc, the title,
     the set's place ("2 of 6"), a seekable line with its times, previous · play · next, the volume, and a drawer with the
     queue ("Up next") and the visitor's own library (every finished song, kept on their profile by itself).
   · SongCard — one ask inside the chat: one song, or a set of 3 or 6. Each song appears as it is composed; the first
     plays by itself, and every next one joins the queue the moment it is ready. One player for the whole house. */

import { Channeling } from "./Channeling";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, Download, ListMusic, Loader2, X, Pause, Play, Repeat, Repeat1, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react";
import { useT } from "@/lib/i18n";
import { downloadTrack, useMusicPlayer, type PlayTrack } from "@/lib/orb/music-player-store";
import { useAetherSongs, type Song, type SongTrack } from "@/lib/orb/aether-songs-store";
import { useMirror } from "@/lib/mirror-store";
import { useProfileNav } from "@/lib/mirror/profile-nav";

const clock = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

/** a song's own colour, from its title — every disc looks like itself */
const hueOf = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360;
  return h;
};

function Disc({ id, spinning, size = 44 }: { id: string; spinning: boolean; size?: number }) {
  const h = hueOf(id);
  return <span className="ap-disc" data-spin={spinning ? "true" : undefined} style={{ "--ap-h": h, width: size, height: size } as CSSProperties} aria-hidden="true" />;
}

function setTracks(song: Song): PlayTrack[] {
  const size = song.tracks.length;
  return song.tracks
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.status === "ready" && t.audioUrl)
    .map(({ t, i }) => ({ id: t.id, title: t.title || "Untitled", url: t.audioUrl!, setId: song.localId, setIndex: i, setSize: size }));
}

const shelfTrack = (t: SongTrack): PlayTrack | null => (t.audioUrl ? { id: t.id, title: t.title || "Untitled", url: t.audioUrl } : null);

/* THE HOUSE'S OWN SONGS (founder, 2026-12-13): only the real songs the founder published — no stand-in tones */
export function useHouseTracks(on: boolean): { tracks: PlayTrack[]; loaded: boolean } {
  const [state, setState] = useState<{ tracks: PlayTrack[]; loaded: boolean }>({ tracks: [], loaded: false });
  useEffect(() => {
    if (!on) return;
    let alive = true;
    void fetch("/api/music/house")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { tracks?: PlayTrack[] } | null) => {
        if (!alive) return;
        setState({ tracks: (d?.tracks ?? []).filter((x) => x.url).map((x) => ({ id: x.id, title: x.title, url: x.url, setId: "house" })), loaded: true });
      })
      .catch(() => alive && setState({ tracks: [], loaded: true }));
    return () => {
      alive = false;
    };
  }, [on]);
  return state;
}

/* ----------------------------- THE PLAYER ----------------------------- */

/** `hall`: the house player, opened from "Music" in the hall's settings — the house's songs and the visitor's own, never by itself */
export function Player({ hall }: { hall?: { onClose: () => void } } = {}) {
  const t = useT();
  const current = useMusicPlayer((s) => s.current);
  const playing = useMusicPlayer((s) => s.playing);
  const time = useMusicPlayer((s) => s.time);
  const duration = useMusicPlayer((s) => s.duration);
  const volume = useMusicPlayer((s) => s.volume);
  const queue = useMusicPlayer((s) => s.queue);
  const waiting = useMusicPlayer((s) => s.waiting);
  const repeat = useMusicPlayer((s) => s.repeat);
  const shelf = useAetherSongs((s) => s.shelf);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"next" | "house" | "library">(hall ? "house" : "next");
  const house = useHouseTracks(!!hall);
  const lineRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void useAetherSongs.getState().refreshShelf();
  }, []);
  /* songs started from the hall keep playing when the visitor walks on (setId "hall"); the Aether's own stop when it is left */
  const library = shelf.map(shelfTrack).filter((x): x is PlayTrack => !!x).map((x) => (hall ? { ...x, setId: "hall" } : x));
  const firstList = hall && house.tracks.length ? house.tracks : library;
  const p = useMusicPlayer.getState();
  const frac = duration > 0 ? Math.min(1, time / duration) : 0;
  const seekAt = (clientX: number) => {
    const r = lineRef.current?.getBoundingClientRect();
    if (r && r.width > 0) p.seek((clientX - r.left) / r.width);
  };
  const shown = tab === "next" ? queue : tab === "house" ? house.tracks : library;
  const idx = current ? queue.findIndex((q) => q.id === current.id) : -1;
  const VolIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div className={hall ? "ap ap--hall" : "ap"} data-open={open || hall ? "true" : undefined} data-testid={hall ? "hall-player" : "am-player"}>
      <div className="ap-bar">
        {current ? <Disc id={current.id} spinning={playing} /> : <span className="ap-disc ap-disc--empty" aria-hidden="true"><ListMusic /></span>}
        <div className="ap-info">
          <strong className="ap-title">{current ? current.title : hall ? t("Music in the hall") : t("Your playlist")}</strong>
          <span className="ap-sub">
            {current && current.setSize && current.setSize > 1
              ? t("Song {i} of {n}", { i: (current.setIndex ?? 0) + 1, n: current.setSize })
              : current
                ? current.setId === "house" ? t("The house") : t("Aether")
                : hall
                  ? t("Nothing plays until you press play")
                  : t("{n} songs in your library", { n: library.length })}
            {waiting && <em className="ap-wait"> · {t("the next song is being composed…")}</em>}
          </span>
        </div>
        <div className="ap-ctl">
          <button type="button" className="ap-btn" onClick={() => p.prev()} disabled={!current} aria-label={t("Previous")} title={t("Previous")}>
            <SkipBack aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ap-btn ap-btn--main"
            onClick={() => (current ? p.toggle() : firstList[0] && p.play(firstList[0], firstList))}
            disabled={!current && firstList.length === 0}
            aria-label={playing ? t("Pause") : t("Play")}
            title={playing ? t("Pause") : t("Play")}
            data-testid="ap-play"
          >
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </button>
          <button type="button" className="ap-btn" onClick={() => p.next()} disabled={!current || idx < 0 || (idx >= queue.length - 1 && repeat !== "all")} aria-label={t("Next")} title={t("Next")}>
            <SkipForward aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ap-btn ap-btn--s"
            data-on={repeat !== "off" ? "true" : undefined}
            onClick={() => p.cycleRepeat()}
            aria-label={repeat === "one" ? t("Repeat this song") : repeat === "all" ? t("Repeat all") : t("Repeat off")}
            title={repeat === "one" ? t("Repeat this song") : repeat === "all" ? t("Repeat all") : t("Repeat off")}
            data-testid="ap-repeat"
          >
            {repeat === "one" ? <Repeat1 aria-hidden="true" /> : <Repeat aria-hidden="true" />}
          </button>
          <button type="button" className="ap-btn ap-btn--s" onClick={() => current && void downloadTrack(current)} disabled={!current} aria-label={t("Download")} title={t("Download")} data-testid="ap-download">
            <Download aria-hidden="true" />
          </button>
          {hall ? (
            <button type="button" className="ap-btn ap-more" onClick={hall.onClose} aria-label={t("Close the player")} title={t("Close the player")} data-testid="hall-player-close">
              <X aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="ap-btn ap-more" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t("Queue and library")} title={t("Queue and library")} data-testid="ap-drawer">
              <ChevronDown aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="ap-line">
        <span className="ap-time">{clock(time)}</span>
        <div
          ref={lineRef}
          className="ap-track"
          role="slider"
          tabIndex={current ? 0 : -1}
          aria-label={t("Position in the song")}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${clock(time)} / ${clock(duration)}`}
          onPointerDown={(e) => {
            if (!current) return;
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            seekAt(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1 && current) seekAt(e.clientX);
          }}
          onKeyDown={(e) => {
            if (!duration) return;
            if (e.key === "ArrowRight") p.seek((time + 5) / duration);
            if (e.key === "ArrowLeft") p.seek((time - 5) / duration);
          }}
        >
          <i className="ap-fill" style={{ width: `${frac * 100}%` }} />
          <i className="ap-knob" style={{ left: `${frac * 100}%` }} />
        </div>
        <span className="ap-time">{clock(duration)}</span>
        <label className="ap-vol" title={t("Volume")}>
          <button type="button" className="ap-btn ap-btn--s" onClick={() => p.setVolume(volume > 0 ? 0 : 1)} aria-label={volume > 0 ? t("Mute") : t("Unmute")}>
            <VolIcon aria-hidden="true" />
          </button>
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => p.setVolume(Number(e.target.value))} aria-label={t("Volume")} />
        </label>
      </div>
      {(open || hall) && (
        <div className="ap-drawer">
          <div className="ap-tabs" role="tablist">
            {hall && (
              <button type="button" role="tab" aria-selected={tab === "house"} onClick={() => setTab("house")}>
                {t("The house")} <em>{house.tracks.length}</em>
              </button>
            )}
            <button type="button" role="tab" aria-selected={tab === "next"} onClick={() => setTab("next")}>
              {t("Up next")}
            </button>
            <button type="button" role="tab" aria-selected={tab === "library"} onClick={() => setTab("library")}>
              {t("Your library")} <em>{library.length}</em>
            </button>
          </div>
          <ul className="ap-list nice-scroll">
            {shown.length === 0 && (
              <li className="ap-empty">
                {tab === "next"
                  ? t("Nothing in the queue yet.")
                  : tab === "house"
                    ? house.loaded
                      ? t("The house's songs are being prepared.")
                      : t("Loading…")
                    : t("Songs you create in the Aether appear here.")}
              </li>
            )}
            {shown.map((tr, i) => {
              const on = current?.id === tr.id;
              return (
                <li key={tr.id} data-on={on ? "true" : undefined}>
                  <button type="button" className="ap-row" onClick={() => (on ? p.toggle() : p.play(tr, shown))}>
                    <span className="ap-n">{on && playing ? <span className="ap-eq" aria-hidden="true"><i /><i /><i /></span> : i + 1}</span>
                    <Disc id={tr.id} spinning={false} size={30} />
                    <span className="ap-row__t">{tr.title}</span>
                  </button>
                  <button type="button" className="ap-btn ap-btn--s ap-row__dl" onClick={() => void downloadTrack(tr)} aria-label={t("Download {name}", { name: tr.title })} title={t("Download")}>
                    <Download aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* --------------------------- ONE ASK IN THE CHAT --------------------------- */

export function SongCard({ song }: { song: Song }) {
  const t = useT();
  const current = useMusicPlayer((s) => s.current);
  const playing = useMusicPlayer((s) => s.playing);
  const time = useMusicPlayer((s) => s.time);
  const duration = useMusicPlayer((s) => s.duration);
  const ready = setTracks(song);
  const total = song.tracks.length || song.count || 1;

  if (song.status === "failed" && ready.length === 0) {
    return (
      <div className="am-song" data-status="failed" data-testid="am-song">
        <div className="am-row am-row--msg">
          <span>{t(song.error ?? "The song could not be made just now. Try again in a moment.")}</span>
          {song.needCredits && (
            <button
              type="button"
              className="am-link"
              onClick={() => {
                useProfileNav.getState().ask("credits");
                useMirror.getState().openProfilePage();
              }}
            >
              {t("Add credits")}
            </button>
          )}
        </div>
      </div>
    );
  }

  const slots = Array.from({ length: total }, (_, i) => song.tracks[i]);
  return (
    <div className="am-song" data-status={song.status} data-testid="am-song">
      <header className="am-head">
        <span>{total > 1 ? t("A set of {n} songs", { n: total }) : t("Your song")}</span>
        <em>{ready.length < total ? t("{r} of {n} ready", { r: ready.length, n: total }) : t("All ready")}</em>
      </header>
      {ready.length === 0 && song.status !== "failed" && <Channeling scene="aether" turn={song.at} />}
      <ol className="am-set">
        {slots.map((tr, i) => {
          const track = tr && tr.status === "ready" && tr.audioUrl ? ready.find((x) => x.id === tr.id) : undefined;
          const on = !!track && current?.id === track.id;
          const failed = tr?.status === "failed";
          return (
            <li key={tr?.id ?? `slot-${i}`} data-on={on ? "true" : undefined} data-state={track ? "ready" : failed ? "failed" : "composing"}>
              {track ? (
                <button type="button" className="am-play" data-on={on && playing ? "true" : undefined} onClick={() => (on ? useMusicPlayer.getState().toggle() : useMusicPlayer.getState().play(track, ready))} aria-label={on && playing ? t("Pause") : t("Play")}>
                  {on && playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                </button>
              ) : failed ? (
                <span className="am-play am-play--off" aria-hidden="true">!</span>
              ) : (
                <span className="am-play am-play--off" aria-hidden="true">
                  <Loader2 className="am-spin" />
                </span>
              )}
              <div className="am-meta">
                <strong>{track ? track.title : failed ? t("This song could not be made; its credits were returned.") : t("Composing song {i}…", { i: i + 1 })}</strong>
                {on ? (
                  <span className="am-bar" aria-hidden="true">
                    <i style={{ width: `${duration > 0 ? Math.round((time / duration) * 100) : 0}%` }} />
                  </span>
                ) : !track && !failed ? (
                  <span className="am-shimmer" aria-hidden="true" />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {ready.length === 0 && <p className="am-note">{t("The first song arrives in a minute or two and plays by itself; the others follow one by one.")}</p>}
    </div>
  );
}
