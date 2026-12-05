"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, Gem, Layers, Maximize2, Minimize2, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { useT } from "@/lib/i18n";
import { glassClick } from "@/lib/mirror/glass-audio";
import { useCrystalPrefs, useCrystalView } from "@/lib/mirror/crystal-prefs";

/* THE CORNER SHARDS — the way out and the controls every crystal scope wears.

   They are faceted fragments of the crystal itself (a chamfered, rimmed shard with its
   own dark glass), never round buttons floating on the art: the Back shard stands at the
   top-left, one Controls shard at the top-right. The Controls shard opens a faceted tray
   that holds what the round discs used to hold, each hand named in words: the glass sound,
   full screen and the crystal/normal view. Nothing was removed; it was gathered.
   44px+ touch targets, keyboard-reachable, Escape closes the tray first, never a trap. */

export function ScopeExit({
  label,
  onExit,
  color,
  className,
  compact,
  iconOnly,
}: {
  compact?: boolean;
  /** the room's own title stands elsewhere; the way back is just the arrow (and the word "Back" where there is width) */
  iconOnly?: boolean;
  label: string;
  onExit: () => void;
  color?: string;
  className?: string;
}) {
  const t = useT();
  return (
    <button
      type="button"
      data-testid="scope-exit"
      aria-label={`${t("Back to the Mirror")} — ${label}`}
      onClick={onExit}
      className={`scope-exit sh-shard sh-shard--back ${className ?? ""}`}
      style={color ? ({ "--sh-accent": color } as CSSProperties) : undefined}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
      {iconOnly ? (
        <span className="sh-label">{t("Back")}</span>
      ) : (
        <span className={`truncate ${compact ? "hidden max-w-[22vw] min-[480px]:inline" : "max-w-[40vw]"}`}>{label}</span>
      )}
    </button>
  );
}

/** the plain-view / crystal-view switch: a labelled hand in the Controls tray */
export function CrystalOverlayToggle({ scope, className, onDone }: { scope: string; className?: string; onDone?: () => void }) {
  const t = useT();
  const view = useCrystalView(scope);
  const setScope = useCrystalPrefs((s) => s.setScope);
  const setGlobal = useCrystalPrefs((s) => s.setGlobal);
  const crystal = view === "crystal";
  return (
    <button
      type="button"
      data-testid="crystal-toggle"
      aria-pressed={crystal}
      aria-label={crystal ? t("Switch to normal view") : t("Switch to crystal view")}
      /* a tap sets this scope AND the global default; the scope keeps its own word after */
      onClick={() => {
        const next = crystal ? "normal" : "crystal";
        setScope(scope, next);
        setGlobal(next);
        onDone?.();
      }}
      className={className}
    >
      {crystal ? <Layers className="h-4 w-4" aria-hidden="true" /> : <Gem className="h-4 w-4" aria-hidden="true" />}
      <span>{crystal ? t("Normal view") : t("Crystal view")}</span>
      <span className="sh-state">{crystal ? t("Crystal") : t("Plain")}</span>
    </button>
  );
}

/** THE CONTROLS SHARD — one fragment for the sound, the full screen and the view */
export function ControlsShard({
  accent,
  sound,
  onSound,
  fullOn,
  onFull,
  crystalScope,
  extra,
  art,
}: {
  /** a world's own configuration jewel: the art is the button, the words stay real text (hidden visually) */
  art?: string;
  accent?: string;
  sound: boolean;
  onSound: () => void;
  /** true while the Mirror stands full screen (the hand then leaves it); undefined when there is no such hand */
  fullOn?: boolean;
  onFull?: () => void;
  /** the scope whose crystal/normal view the last hand switches (omitted outside a worn fragment) */
  crystalScope?: string;
  extra?: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      /* the tray is the topmost thing: it closes first, and the way back stays */
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      btn.current?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  return (
    <div className="sh-wrap" style={accent ? ({ "--sh-accent": accent } as CSSProperties) : undefined}>
      <button
        ref={btn}
        type="button"
        data-testid="fragments-controls"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t("Controls — sound, full screen, crystal view")}
        onClick={() => {
          glassClick(2);
          setOpen((v) => !v);
        }}
        className={art ? "cw-config-jewel" : "sh-shard sh-shard--tool"}
      >
        {art ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art} alt="" aria-hidden="true" draggable={false} />
            <span className="sr-only">{t("Controls")}</span>
          </>
        ) : (
          <>
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="sh-label">{t("Controls")}</span>
          </>
        )}
      </button>
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-hidden="true" className="sh-scrim" onClick={() => setOpen(false)} />
          <div role="group" aria-label={t("Controls")} data-testid="fragments-tray" data-crystal-room="controls" className="sh-tray">
            <button ref={first} type="button" data-testid="fragments-sound" aria-pressed={sound} onClick={onSound} className="rm-pill sh-item">
              {sound ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
              <span>{t("Glass sound")}</span>
              <span className="sh-state">{sound ? t("On") : t("Off")}</span>
            </button>
            {onFull && (
              <button
                type="button"
                data-testid="fragments-fullscreen"
                onClick={() => {
                  setOpen(false);
                  onFull();
                }}
                className="rm-pill sh-item"
              >
                {fullOn ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
                <span>{fullOn ? t("Leave full screen") : t("Full screen")}</span>
              </button>
            )}
            {crystalScope && <CrystalOverlayToggle scope={crystalScope} className="rm-pill sh-item" onDone={() => setOpen(false)} />}
            {extra}
          </div>
        </>
      )}
    </div>
  );
}
