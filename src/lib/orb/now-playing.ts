"use client";

/* THE PHONE'S OWN CONTROLS (founder, 2026-12-29: "talk while the screen goes off, and pause or play at the top of the screen, same as
   the music player") — the lock screen and the notification show ONE thing at a time: the music, the Book's narrator or the Mirror's
   voice. Whoever began last is shown; when it ends, the one before it returns. */

export type NowOwner = "music" | "narrator" | "mirror";
export interface NowPlaying {
  title: string;
  artist: string;
  actions: Partial<Record<MediaSessionAction, MediaSessionActionHandler>>;
}

const ACTIONS: MediaSessionAction[] = ["play", "pause", "stop", "nexttrack", "previoustrack", "seekto"];
const line: { owner: NowOwner; now: NowPlaying; playing: boolean }[] = [];

function show() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;
  const top = line.at(-1);
  try {
    ms.metadata = top
      ? new MediaMetadata({ title: top.now.title, artist: top.now.artist, artwork: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] })
      : null;
    ms.playbackState = top ? (top.playing ? "playing" : "paused") : "none";
  } catch {
    /* an older browser keeps the plain controls */
  }
  for (const a of ACTIONS) {
    try {
      ms.setActionHandler(a, top?.now.actions[a] ?? null);
    } catch {
      /* this browser does not know this button */
    }
  }
  if (top?.owner !== "music") {
    try {
      ms.setPositionState();
    } catch {
      /* no position to clear */
    }
  }
}

export function claimNow(owner: NowOwner, now: NowPlaying): void {
  const i = line.findIndex((x) => x.owner === owner);
  if (i >= 0) line.splice(i, 1);
  line.push({ owner, now, playing: true });
  show();
}

export function nowIsPlaying(owner: NowOwner, playing: boolean): void {
  const me = line.find((x) => x.owner === owner);
  if (!me || me.playing === playing) return;
  me.playing = playing;
  /* music started again while a finished voice still stood in front */
  if (playing && line.at(-1) !== me && !line.at(-1)!.playing) {
    line.splice(line.indexOf(me), 1);
    line.push(me);
  }
  show();
}

export function releaseNow(owner: NowOwner): void {
  const i = line.findIndex((x) => x.owner === owner);
  if (i < 0) return;
  line.splice(i, 1);
  show();
}

export const nowShown = (): NowOwner | null => line.at(-1)?.owner ?? null;
