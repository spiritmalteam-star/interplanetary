"use client";

/* THE HALL'S MUSIC (founder, 2026-12-13) — chosen in the app's settings: the house's healing frequencies or the visitor's own songs.
   It never starts by itself: only after the visitor chose it, and (as browsers require) only after a touch in the hall. The list
   flows on (repeat all). Leaving the Aether no longer silences it while it is chosen; turning it Off does. */

import { useEffect } from "react";
import { HOUSE_PLAYLIST, useMusicPlayer, type PlayTrack } from "@/lib/orb/music-player-store";
import { useAetherSongs } from "@/lib/orb/aether-songs-store";

export function useHallMusic(choice: "off" | "house" | "mine", untitled: string): void {
  useEffect(() => {
    if (choice === "off") return;
    if (choice === "mine") void useAetherSongs.getState().refreshShelf();
    /* the house's own ten songs, when the founder has made them (until then, the house's frequencies) */
    let house: PlayTrack[] = [];
    void fetch("/api/music/house")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { tracks?: PlayTrack[] } | null) => {
        house = (d?.tracks ?? []).map((x) => ({ id: x.id, title: x.title, url: x.url, setId: "house" }));
      })
      .catch(() => undefined);
    const start = () => {
      const mine = useAetherSongs.getState().shelf.flatMap((sg) => (sg.audioUrl ? [{ id: sg.id, title: sg.title || untitled, url: sg.audioUrl }] : []));
      const list = choice === "mine" && mine.length ? mine : house.length ? house : HOUSE_PLAYLIST;
      const p = useMusicPlayer.getState();
      if (p.playing) return;
      if (p.repeat === "off") p.cycleRepeat();
      p.play(list[0], list);
    };
    start();
    if (useMusicPlayer.getState().playing) return;
    const once = () => start();
    window.addEventListener("pointerdown", once, { once: true });
    return () => window.removeEventListener("pointerdown", once);
  }, [choice, untitled]);
}
