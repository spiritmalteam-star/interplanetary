"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { Gem, History, Layers, Maximize2, Minimize2, Moon, Plus, Sun, Volume2, VolumeX } from "lucide-react";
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

/** the universal jewels (the final design package) — one set of hands for every room */
export const NAV_ART = "/crystal-world/final/nav/";

/** a chat-bearing room tells the shared Configuration tray which conversations it holds, so history and a fresh page live THERE */
export interface ChromeContextValue { surface?: string; openHistory?: () => void; newChat?: () => void }
export const ChromeContext = createContext<ChromeContextValue>({});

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
  void compact;
  void iconOnly;
  return (
    <button
      type="button"
      data-testid="scope-exit"
      aria-label={`${t("Back to the Mirror")} — ${label}`}
      onClick={onExit}
      className={`scope-exit sh-jewel ${className ?? ""}`}
      style={color ? ({ "--sh-accent": color } as CSSProperties) : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${NAV_ART}back.webp`} alt="" aria-hidden="true" draggable={false} />
      <span className="sr-only">{t("Back")}</span>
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
  const chrome = useContext(ChromeContext);
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [canFull, setCanFull] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);

  /* EXPAND — the room already fills the viewport; Expand asks the browser for its own full screen where one exists (never faked) */
  useEffect(() => {
    setCanFull(typeof document !== "undefined" && Boolean(document.fullscreenEnabled));
    const on = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleBrowserFull = () => {
    glassClick(2);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  const flipTheme = () => {
    const root = document.documentElement;
    root.classList.add("theme-anim");
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
    window.setTimeout(() => root.classList.remove("theme-anim"), 560);
  };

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
        className="cw-config-jewel"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art ?? `${NAV_ART}configuration.webp`} alt="" aria-hidden="true" draggable={false} />
        <span className="sr-only">{t("Controls")}</span>
      </button>
      {canFull && (
        <button type="button" data-testid="fragments-expand" aria-pressed={isFull} aria-label={isFull ? t("Leave full screen") : t("Expand")} onClick={toggleBrowserFull} className="cw-config-jewel cw-expand-jewel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${NAV_ART}expand.webp`} alt="" aria-hidden="true" draggable={false} />
          <span className="sr-only">{isFull ? t("Leave full screen") : t("Expand")}</span>
        </button>
      )}
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-hidden="true" className="sh-scrim" onClick={() => setOpen(false)} />
          <div role="group" aria-label={t("Controls")} data-testid="fragments-tray" data-crystal-room="controls" className="sh-tray">
            {chrome.openHistory && (
              <button ref={first} type="button" data-testid="cw-history" onClick={() => { setOpen(false); chrome.openHistory?.(); }} className="rm-pill sh-item">
                <History className="h-4 w-4" aria-hidden="true" />
                <span>{t("Your conversations")}</span>
              </button>
            )}
            {chrome.newChat && (
              <button type="button" data-testid="cw-new" onClick={() => { setOpen(false); chrome.newChat?.(); }} className="rm-pill sh-item">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t("Begin a new conversation")}</span>
              </button>
            )}
            <button type="button" data-testid="fragments-theme" onClick={flipTheme} className="rm-pill sh-item">
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              <span>{t("Toggle theme")}</span>
              <span className="sh-state">{resolvedTheme === "dark" ? t("Night") : t("Pearl")}</span>
            </button>
            <button ref={chrome.openHistory ? undefined : first} type="button" data-testid="fragments-sound" aria-pressed={sound} onClick={onSound} className="rm-pill sh-item">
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
