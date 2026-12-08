"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Heart, Music4, Play, Trash2, Wand2 } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { LC_MODES, type LcTrack } from "@/lib/data/light-codes";
import { cn } from "@/lib/utils";

/**
 * THE GALLERY OF DISCS — the Aether palace's library.
 *
 * Every transmission this device (and, when signed in, the house vault) keeps stands as one
 * luminous disc in a gallery. It is the same shelf the old player folded inside itself — the same
 * store (`lcHistory`), the same hands (`playLc`, `toggleLcFavorite`, `reshapeLc`, `forgetLc`) —
 * but it stands in the room itself, reachable before any sound is playing, and every hand is
 * always visible and 44px (the old row hid them behind hover, which a finger never has).
 * Forgetting asks twice: a stray touch never erases a composition.
 */

function fmt(s?: number): string {
  if (!s || !Number.isFinite(s)) return "";
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

/** a calm hue per disc, from the id alone — the gallery has variety without any stored art */
function hueOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}

export function AetherLibrary({ onClose, onPlayed }: { onClose: () => void; onPlayed: () => void }) {
  const t = useT();
  const history = useMirror((s) => s.lcHistory);
  const live = useMirror((s) => s.lcTrack);
  const playLc = useMirror((s) => s.playLc);
  const reshapeLc = useMirror((s) => s.reshapeLc);
  const forgetLc = useMirror((s) => s.forgetLc);
  const toggleFav = useMirror((s) => s.toggleLcFavorite);
  const [armed, setArmed] = useState<string | null>(null);
  const armTimer = useRef<number | null>(null);

  useEffect(() => () => { if (armTimer.current) window.clearTimeout(armTimer.current); }, []);

  const arm = (id: string) => {
    if (armTimer.current) window.clearTimeout(armTimer.current);
    setArmed(id);
    armTimer.current = window.setTimeout(() => setArmed(null), 4200);
  };

  const modeName = (tr: LcTrack) =>
    tr.durable && !tr.intention ? t("Kept transmission") : t(LC_MODES.find((m) => m.id === tr.mode)?.name ?? tr.mode);

  return (
    <div className="ax-library" data-testid="lc-library" aria-label={t("My transmissions")}>
      <header className="ax-library__head">
        <span aria-hidden="true" className="ax-library__orn">♪</span>
        <h2 className="ax-library__title">{t("My transmissions")}</h2>
        <p className="ax-library__note">{t("Every sound this device keeps — touch a disc to hear it.")}</p>
      </header>

      {history.length === 0 ? (
        <p className="ax-library__empty" data-testid="lc-library-empty">
          {t("Nothing woven yet — the sounds you weave will rest here, ready to listen.")}
        </p>
      ) : (
        <div className="ax-library__grid" data-testid="lc-shelf">
          {history.map((tr) => {
            const isLive = live?.id === tr.id;
            const canReshape = LC_MODES.some((m) => m.id === tr.mode) && Boolean(tr.intention);
            return (
              <article
                key={tr.id}
                className="ax-disc"
                data-live={isLive ? "true" : undefined}
                style={{ "--ax-hue": String(hueOf(tr.id)) } as CSSProperties}
                data-testid="lc-disc"
              >
                <button
                  type="button"
                  className="ax-disc__play"
                  onClick={() => {
                    void playLc(tr);
                    onPlayed();
                  }}
                  aria-label={`${t("Play")} ${tr.title}`}
                  data-testid={`lc-history-play-${tr.id}`}
                >
                  {isLive ? <Music4 className="size-6" aria-hidden="true" /> : <Play className="size-6 translate-x-[2px]" aria-hidden="true" />}
                </button>
                <div className="ax-disc__body">
                  <h3 className="ax-disc__name">{tr.title}</h3>
                  <p className="ax-disc__meta">
                    {modeName(tr)}
                    {" · "}
                    {new Date(tr.createdAt).toLocaleDateString()}
                    {tr.duration ? ` · ${fmt(tr.duration)}` : ""}
                  </p>
                  {isLive && <p className="ax-disc__live">{t("On the dome")}</p>}
                  <div className="ax-disc__hands">
                    {tr.durable && (
                      <button
                        type="button"
                        className="rm-pill rm-pill--icon"
                        onClick={() => toggleFav(tr.id)}
                        aria-pressed={Boolean(tr.favorite)}
                        aria-label={tr.favorite ? `${t("Unfavorite")} ${tr.title}` : `${t("Favorite")} ${tr.title}`}
                        data-testid={`lc-favorite-${tr.id}`}
                      >
                        <Heart className={cn("size-4", tr.favorite && "fill-current")} aria-hidden="true" />
                      </button>
                    )}
                    {canReshape && (
                      <button
                        type="button"
                        className="rm-pill rm-pill--icon"
                        onClick={() => reshapeLc(tr)}
                        aria-label={`${t("Reshape")} ${tr.title}`}
                        data-testid={`lc-reshape-${tr.id}`}
                      >
                        <Wand2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      className={cn("rm-pill", armed === tr.id ? "ax-disc__forget--armed" : "rm-pill--icon")}
                      onClick={() => {
                        if (armed === tr.id) {
                          setArmed(null);
                          forgetLc(tr.id);
                        } else arm(tr.id);
                      }}
                      aria-label={armed === tr.id ? `${t("Forget")} ${tr.title} — ${t("touch again to confirm")}` : `${t("Forget")} ${tr.title}`}
                      data-testid={`lc-forget-${tr.id}`}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      {armed === tr.id && <span>{t("Forget it?")}</span>}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <button type="button" onClick={onClose} className="rm-pill ax-library__back" data-testid="lc-library-close">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("Back to the palace")}
      </button>
    </div>
  );
}
