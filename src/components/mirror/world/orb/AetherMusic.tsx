"use client";

/* THE AETHER'S MUSIC IN THE CHAT (founder, 2026-12-13)
   · SongCard — a song the Mirror composes from the visitor's words, inside the conversation: rendering, then playable
   · Playlist — above the Aether's chat (and HealX's, to heal while listening): every finished song of the visitor's own
     shelf, saved to their profile by itself. One player for the whole house: a new song stops the one before. */

import { useEffect, useState } from "react";
import { ListMusic, Loader2, Pause, Play } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMusicPlayer, type PlayTrack } from "@/lib/orb/music-player-store";
import { useAetherSongs, type Song, type SongTrack } from "@/lib/orb/aether-songs-store";
import { useMirror } from "@/lib/mirror-store";
import { useProfileNav } from "@/lib/mirror/profile-nav";

const asPlay = (t: SongTrack): PlayTrack | null => (t.audioUrl ? { id: t.id, title: t.title || "Untitled", url: t.audioUrl } : null);

function PlayButton({ track, queue }: { track: PlayTrack; queue?: PlayTrack[] }) {
  const t = useT();
  const current = useMusicPlayer((s) => s.current);
  const playing = useMusicPlayer((s) => s.playing);
  const on = current?.id === track.id && playing;
  return (
    <button
      type="button"
      className="am-play"
      data-on={on ? "true" : undefined}
      onClick={() => (on ? useMusicPlayer.getState().toggle() : useMusicPlayer.getState().play(track, queue))}
      aria-label={on ? t("Pause") : t("Play")}
      title={on ? t("Pause") : t("Play")}
    >
      {on ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
    </button>
  );
}

export function SongCard({ song }: { song: Song }) {
  const t = useT();
  const progress = useMusicPlayer((s) => s.progress);
  const current = useMusicPlayer((s) => s.current);
  const ready = song.tracks.map(asPlay).filter((x): x is PlayTrack => !!x);
  return (
    <div className="am-song" data-status={song.status} data-testid="am-song">
      {song.status === "ready" && ready.length ? (
        ready.map((tr) => (
          <div key={tr.id} className="am-row">
            <PlayButton track={tr} queue={ready} />
            <div className="am-meta">
              <strong>{tr.title}</strong>
              <span className="am-bar" aria-hidden="true">
                <i style={{ width: `${current?.id === tr.id ? Math.round(progress * 100) : 0}%` }} />
              </span>
            </div>
          </div>
        ))
      ) : song.status === "failed" ? (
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
      ) : (
        <div className="am-row am-row--msg">
          <Loader2 className="am-spin" aria-hidden="true" />
          <span>{t("The Mirror is composing your song… it takes a minute or two.")}</span>
        </div>
      )}
    </div>
  );
}

export function Playlist() {
  const t = useT();
  const shelf = useAetherSongs((s) => s.shelf);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void useAetherSongs.getState().refreshShelf();
  }, []);
  const tracks = shelf.map(asPlay).filter((x): x is PlayTrack => !!x);
  const current = useMusicPlayer((s) => s.current);
  return (
    <div className="am-list" data-open={open ? "true" : undefined} data-testid="am-playlist">
      <button type="button" className="am-list__head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <ListMusic aria-hidden="true" />
        <span>{current ? current.title : t("Your playlist")}</span>
        <em>{tracks.length}</em>
      </button>
      {current && <PlayButton track={current} queue={tracks} />}
      {open && (
        <ul className="am-list__items nice-scroll">
          {tracks.length === 0 && <li className="am-empty">{t("Songs you create in the Aether appear here.")}</li>}
          {tracks.map((tr) => (
            <li key={tr.id} data-on={current?.id === tr.id ? "true" : undefined}>
              <PlayButton track={tr} queue={tracks} />
              <span>{tr.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
