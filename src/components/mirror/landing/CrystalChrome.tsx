"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { ArrowLeft, Cable, Crown, Gem, Languages, MoonStar, History, Layers, Maximize2, Minimize2, Moon, Music2, Plus, Settings2, Sparkles, Sun, Volume2, VolumeX } from "lucide-react";
import { useOrbPrefs } from "@/lib/orb/orb-prefs-store";
import { LanguageButton } from "@/components/mirror/LanguageButton";
import { setVisualsChoice, usePerfMode } from "@/lib/perf-mode";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { FounderControlCenter } from "@/components/mirror/admin/FounderControlCenter";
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
      {/* drawn, not painted: the room's own colour rings the arrow (.ch-btn) */}
      <ArrowLeft className="ch-ico" aria-hidden="true" />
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
  theme = false,
}: {
  /** the pearl/night choice lives only at the home: every worn room is lit by its own night */
  theme?: boolean;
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
  /* THE FOUNDER CONTROL CENTER (founder, 2026-12-13): a small crown in the tray, for the founder alone (the server re-checks) */
  const founder = useMirror((s) => Boolean(s.me?.admin));
  const [controlOpen, setControlOpen] = useState(false);
  /* light visuals rest the liquid and the swim (phones by default); the visitor may choose either way here */
  const lite = usePerfMode((s) => s.lite);
  /* the Orb's cables (the lines and panels around the central Mirror) — only in the Mirror chamber's tray */
  const cablesOn = useOrbPrefs((s) => s.prefs.hudModeEnabled);
  const darkHall = useOrbPrefs((s) => s.prefs.darkHall === true);
  const hallMusic = useOrbPrefs((s) => s.prefs.hallMusic ?? "off");
  /* the central Mirror's tray keeps only what it needs (founder): no visuals switch, no "normal view" */
  const inHall = chrome.surface === "interplanetary";
  const btn = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);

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
        aria-label={t("Configuration")}
        onClick={() => {
          glassClick(2);
          setOpen((v) => !v);
        }}
        className="cw-config-jewel"
        data-art={art ? "custom" : undefined}
      >
        <Settings2 className="ch-ico" aria-hidden="true" />
        <span className="sr-only">{t("Controls")}</span>
      </button>
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-hidden="true" className="sh-scrim" onClick={() => setOpen(false)} />
          <div role="group" aria-label={t("Controls")} data-testid="fragments-tray" data-crystal-room="controls" className="sh-tray">
            <div className="sh-tray__list">
            {founder && (
              <button type="button" data-testid="cw-founder" onClick={() => { setOpen(false); setControlOpen(true); }} className="rm-pill sh-item sh-item--founder">
                <Crown className="h-4 w-4" aria-hidden="true" />
                <span>Founder Control Center</span>
              </button>
            )}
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
            {theme && !inHall && (
            <button type="button" data-testid="fragments-theme" onClick={flipTheme} className="rm-pill sh-item">
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              <span>{t("Toggle theme")}</span>
              <span className="sh-state">{resolvedTheme === "dark" ? t("Night") : t("Pearl")}</span>
            </button>
            )}
            <button ref={chrome.openHistory ? undefined : first} type="button" data-testid="fragments-sound" aria-pressed={sound} onClick={onSound} className="rm-pill sh-item">
              {sound ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
              <span>{t("Glass sound")}</span>
              <span className="sh-state">{sound ? t("On") : t("Off")}</span>
            </button>
            {!inHall && (
            <button type="button" data-testid="fragments-visuals" aria-pressed={!lite} onClick={() => setVisualsChoice(lite ? "full" : "light")} className="rm-pill sh-item">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{t("Living visuals")}</span>
              <span className="sh-state">{lite ? t("Light") : t("Full")}</span>
            </button>
            )}
            {inHall && (
              /* the house's language (founder): every word of the house and every reply of the Mirror follow it */
              <div className="rm-pill sh-item sh-lang">
                <Languages className="h-4 w-4" aria-hidden="true" />
                <span id="hall-lang-name">{t("Language")}</span>
                <LanguageButton onImage dropUp={false} testId="hall-language" labelledBy="hall-lang-name" />
              </div>
            )}
            {inHall && (
              /* THE HALL'S MUSIC (founder, 2026-12-13): off · the house's healing frequencies · the visitor's own songs */
              <button
                type="button"
                data-testid="hall-music"
                onClick={() => useOrbPrefs.getState().set({ hallMusic: hallMusic === "off" ? "house" : hallMusic === "house" ? "mine" : "off" })}
                className="rm-pill sh-item"
              >
                <Music2 className="h-4 w-4" aria-hidden="true" />
                <span>{t("Music in the hall")}</span>
                <span className="sh-state">{hallMusic === "house" ? t("Frequencies") : hallMusic === "mine" ? t("My songs") : t("Off")}</span>
              </button>
            )}
            {inHall && (
              /* the coolest phone: Light visuals (founder, 2026-12-13 — the setting now lives where the hall is) */
              <button type="button" data-testid="hall-visuals" aria-pressed={!lite} onClick={() => setVisualsChoice(lite ? "full" : "light")} className="rm-pill sh-item">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t("Living visuals")}</span>
                <span className="sh-state">{lite ? t("Light") : t("Full")}</span>
              </button>
            )}
            {inHall && (
              <button type="button" data-testid="hall-dark-toggle" role="switch" aria-checked={darkHall} onClick={() => useOrbPrefs.getState().set({ darkHall: !darkHall })} className="rm-pill sh-item">
                <MoonStar className="h-4 w-4" aria-hidden="true" />
                <span>{t("Darker hall")}</span>
                <span className="sh-state">{darkHall ? t("On") : t("Off")}</span>
              </button>
            )}
            {chrome.surface === "interplanetary" && (
              <button type="button" data-testid="orb-cables-toggle" aria-pressed={cablesOn} onClick={() => useOrbPrefs.getState().set({ hudModeEnabled: !cablesOn })} className="rm-pill sh-item">
                <Cable className="h-4 w-4" aria-hidden="true" />
                <span>{t("Cables")}</span>
                <span className="sh-state">{cablesOn ? t("On") : t("Off")}</span>
              </button>
            )}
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
            {crystalScope && !inHall && <CrystalOverlayToggle scope={crystalScope} className="rm-pill sh-item" onDone={() => setOpen(false)} />}
            {extra}
            </div>
          </div>
        </>
      )}
      {founder && <FounderControlCenter open={controlOpen} onClose={() => setControlOpen(false)} />}
    </div>
  );
}
