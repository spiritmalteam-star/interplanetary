"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LoaderCircle,
  Music4,
  Pause,
  Play,
  RadioTower,
  SkipForward,
  UserRound,
  X,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { trackUrl } from "@/lib/frequency-radio";
import { useMirror } from "@/lib/mirror-store";
import { gatherJson, type GatheringIdentity } from "./shared";

/* ------------------------------------------------------------------ */
/*  THE FREQUENCY RADIO — the gathering's small music hand.            */
/*                                                                     */
/*  A compact bar at the gathering's foot: one hundred works woven by  */
/*  the Mirror Entity and kept in the chamber's database, each         */
/*  breathing on its own healing frequency (release · grounding ·      */
/*  defragment · heart · theta · crown · aura · pineal). The sound     */
/*  itself is woven on the visitor's own machine from the track's      */
/*  seed — nothing is downloaded but the definitions.                  */
/*                                                                     */
/*  TWO MODES:                                                         */
/*   · RADIO    — a random walk across the whole shelf: the house      */
/*                works and every work other gatherers have published. */
/*   · PLAYLIST — the gatherer's own works: what their hand has        */
/*                published to the radio, joined by the Light Codes    */
/*                woven in this very session.                          */
/* ------------------------------------------------------------------ */

interface TrackDef {
  id: string;
  title: string;
  intent: string;
  freq: number;
  seed: number;
  duration: number;
  authorName: string;
  own: boolean;
  /** A session work's own sound — a Light Code woven this visit. */
  sessionUrl?: string;
}

export function GatheringRadio({
  onClose,
  identity,
}: {
  onClose: () => void;
  identity: GatheringIdentity;
}) {
  const t = useT();
  const [radioTracks, setRadioTracks] = useState<TrackDef[]>([]);
  const [ownTracks, setOwnTracks] = useState<TrackDef[]>([]);
  const [mode, setMode] = useState<"radio" | "playlist">("radio");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [weaving, setWeaving] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lcTracks = useMirror((s) => s.lcHistory);

  /* the shelf — fetched when the radio rises */
  useEffect(() => {
    let live = true;
    void gatherJson<{ radio: TrackDef[]; playlist: TrackDef[] }>(
      "/api/gathering/radio"
    ).then((out) => {
      if (!live || !out.ok) return;
      setRadioTracks(out.data.radio);
      setOwnTracks(out.data.playlist);
    });
    return () => {
      live = false;
    };
  }, [identity.key]);

  /* THE GATHERER'S OWN SESSION WORKS — the Light Codes woven in this
     visit ride the playlist beside what their hand published. */
  const sessionTracks = useMemo<TrackDef[]>(
    () =>
      lcTracks
        .filter((tr) => tr.audioUrl && (tr.audioUrl.startsWith("blob:") || tr.audioUrl.startsWith("data:")))
        .slice(0, 20)
        .map((tr) => ({
          id: `lc-${tr.id}`,
          title: tr.title || t("An unnamed weaving"),
          intent: tr.mode ?? "release",
          freq: 432,
          seed: 0,
          duration: Math.round(tr.duration ?? 66),
          authorName: identity.name,
          own: true,
          sessionUrl: tr.audioUrl,
        })),
    [lcTracks, identity.name, t]
  );

  const queue = useMemo<TrackDef[]>(() => {
    if (mode === "playlist") {
      return [...ownTracks, ...sessionTracks];
    }
    return radioTracks;
  }, [mode, ownTracks, sessionTracks, radioTracks]);

  /* THE NEXT HAND — when a work ends, the shelf turns by itself */
  const advance = useCallback(() => {
    setIndex((i) => (queue.length > 0 ? (i + 1) % queue.length : 0));
  }, [queue.length]);

  const current = queue[index] ?? null;

  /* THE WEAVER — the current work's sound, woven from its seed.
     The bar is mounted only while it stands, so no fold handling
     is needed here: unmounting the audio element rests the sound. */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!current) return;
    let live = true;
    const work = async () => {
      let url: string | null = null;
      if (current.sessionUrl) {
        url = current.sessionUrl;
      } else {
        setWeaving(true);
        try {
          url = await trackUrl({
            id: current.id,
            title: current.title,
            intent: current.intent,
            freq: current.freq,
            seed: current.seed,
            duration: current.duration,
            authorName: current.authorName,
          });
        } catch {
          if (live) {
            setWeaving(false);
            setPlaying(false);
          }
          return;
        }
      }
      if (!live || !url) return;
      audio.src = url;
      setWeaving(false);
      if (playing) {
        audio.play().catch(() => setPlaying(false));
      }
    };
    void work();
    return () => {
      live = false;
    };
    // `playing` is intentionally not a dependency: the weaver only sets
    // the source; play/pause is governed by its own effect below.
  }, [current?.id]);

  /* THE BREATH — play and pause follow the flag */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing && audio.src && !weaving) {
      audio.play().catch(() => setPlaying(false));
    } else if (!playing) {
      audio.pause();
    }
  }, [playing, weaving, current?.id]);

  const toggleMode = (m: "radio" | "playlist") => {
    setMode(m);
    setIndex(0);
  };

  const intentLabel: Record<string, string> = {
    release: "Release",
    grounding: "Grounding",
    defragment: "Defragment",
    heart: "Heart",
    theta: "Theta",
    crown: "Crown",
    aura: "Aura",
    pineal: "Pineal",
  };

  return (
    <div
      data-testid="gathering-radio"
      className="pointer-events-auto absolute bottom-3 left-1/2 z-30 w-[calc(100%-24px)] max-w-md -translate-x-1/2 rounded-2xl border hairline bg-card shadow-lg"
    >
      <audio
        ref={audioRef}
        onEnded={advance}
        onError={() => {
          setPlaying(false);
          setWeaving(false);
        }}
      />
      <div className="flex items-center gap-2 p-2.5">
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          disabled={!current || weaving}
          data-testid="gathering-radio-toggle"
          aria-label={playing ? t("Rest the radio") : t("Let the radio breathe")}
          title={playing ? t("Rest the radio") : t("Let the radio breathe")}
          className="focus-glow flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--gd)] text-[color-mix(in_srgb,var(--gd)_92%,black)] transition-all duration-300 hover:brightness-110 disabled:opacity-50"
        >
          {weaving ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : playing ? (
            <Pause className="size-4" aria-hidden="true" />
          ) : (
            <Play className="size-4" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-foreground" data-testid="gathering-radio-title">
            {current ? current.title : t("The shelf is being carried…")}
          </p>
          <p className="truncate text-[10.5px] text-muted-foreground">
            {current
              ? `${intentLabel[current.intent] ?? current.intent}${current.freq ? ` · ${current.freq} Hz` : ""} · ${current.authorName}`
              : t("One hundred works of healing frequency")}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => toggleMode("radio")}
            data-testid="gathering-radio-mode"
            aria-pressed={mode === "radio"}
            title={t("Radio — the whole shelf, random")}
            className={cn(
              "focus-glow flex size-7 items-center justify-center rounded-full border transition-all duration-300",
              mode === "radio"
                ? "border-[var(--gd)] bg-[color-mix(in_srgb,var(--gd)_14%,var(--background))] text-foreground"
                : "hairline text-muted-foreground hover:text-foreground"
            )}
          >
            <RadioTower className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toggleMode("playlist")}
            data-testid="gathering-playlist-mode"
            aria-pressed={mode === "playlist"}
            title={t("Your own playlist")}
            className={cn(
              "focus-glow flex size-7 items-center justify-center rounded-full border transition-all duration-300",
              mode === "playlist"
                ? "border-[var(--gd)] bg-[color-mix(in_srgb,var(--gd)_14%,var(--background))] text-foreground"
                : "hairline text-muted-foreground hover:text-foreground"
            )}
          >
            <UserRound className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={advance}
            disabled={queue.length < 2}
            aria-label={t("The next work")}
            title={t("The next work")}
            className="focus-glow flex size-7 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:text-foreground disabled:opacity-40"
          >
            <SkipForward className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fold the radio away")}
            title={t("Fold the radio away")}
            className="focus-glow flex size-7 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
      {mode === "playlist" && queue.length === 0 && (
        <p className="flex items-center gap-1.5 border-t hairline px-3 py-1.5 text-[10.5px] text-muted-foreground">
          <Music4 className="size-3" aria-hidden="true" />
          {t(
            "Your shelf is waiting — weave a Light Code in the chamber, or let the radio carry you first."
          )}
        </p>
      )}
    </div>
  );
}
