"use client";

/* THE MINI PLAYER (founder, 2026-12-17) — a very small music orb at the top of every Mirror's conversation, wearing that Mirror's
   own colour, to accompany the journey if the visitor wishes: play / pause, previous / next, a whisper of volume, and a short list
   to choose from (the house's songs, then the visitor's own). Nothing plays by itself — music starts only when they press play,
   and it keeps playing while they walk from Mirror to Mirror (the house player's songs are never stopped by leaving a scope). */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMusicPlayer, type PlayTrack } from "@/lib/orb/music-player-store";
import { useAetherSongs } from "@/lib/orb/aether-songs-store";
import { useHouseTracks } from "./AetherMusic";

export function MiniPlayer({ accent, label }: { accent: string; label: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const current = useMusicPlayer((s) => s.current);
  const playing = useMusicPlayer((s) => s.playing);
  const volume = useMusicPlayer((s) => s.volume);
  const shelf = useAetherSongs((s) => s.shelf);
  const house = useHouseTracks(open);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    void useAetherSongs.getState().refreshShelf();
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  /* the songs to choose from — marked "hall" so walking to another Mirror never stops them */
  const mine = shelf.flatMap((x) => (x.audioUrl ? [{ id: x.id, title: x.title || "Untitled", url: x.audioUrl, setId: "hall" } as PlayTrack] : []));
  const list: PlayTrack[] = [...house.tracks.map((x) => ({ ...x, setId: "hall" })), ...mine].slice(0, 30);
  const p = useMusicPlayer.getState();
  const start = (tr: PlayTrack) => p.play(tr, list);

  return (
    <div className="mp" ref={box} style={{ "--mp-c": accent } as CSSProperties} data-open={open || undefined}>
      <button
        type="button"
        className="mp-orb"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("Music for your journey in {scope}", { scope: t(label) })}
        title={t("Music for your journey")}
        data-playing={playing || undefined}
        data-testid="mini-player"
      >
        <Music2 aria-hidden="true" />
      </button>
      {open && (
        <div className="mp-panel" role="dialog" aria-label={t("Music for your journey")} data-testid="mini-player-panel">
          <p className="mp-now">{current ? current.title : t("Choose a sound to accompany you")}</p>
          <div className="mp-row">
            <button type="button" className="mp-btn" onClick={() => p.prev()} disabled={!current} aria-label={t("Previous")}>
              <SkipBack aria-hidden="true" />
            </button>
            <button
              type="button"
              className="mp-btn mp-play"
              onClick={() => (current ? p.toggle() : list[0] && start(list[0]))}
              disabled={!current && list.length === 0}
              aria-label={playing ? t("Pause") : t("Play")}
              data-testid="mini-player-play"
            >
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>
            <button type="button" className="mp-btn" onClick={() => p.next()} disabled={!current} aria-label={t("Next")}>
              <SkipForward aria-hidden="true" />
            </button>
            <input
              className="mp-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => p.setVolume(Number(e.target.value))}
              aria-label={t("Volume")}
            />
          </div>
          <ul className="mp-list nice-scroll">
            {list.length === 0 && <li className="mp-empty">{house.loaded ? t("No songs yet — compose one in the Aether.") : t("Reading the songs…")}</li>}
            {list.map((tr) => (
              <li key={tr.id}>
                <button type="button" className="mp-track" aria-current={current?.id === tr.id || undefined} onClick={() => start(tr)}>
                  {tr.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
