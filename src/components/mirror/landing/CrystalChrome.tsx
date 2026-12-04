"use client";

import { ArrowLeft, Gem, Layers } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useCrystalPrefs, useCrystalView } from "@/lib/mirror/crystal-prefs";

/* The two controls EVERY crystal scope wears: a way out and a way to
   the plain view. 44px touch targets, keyboard-reachable, never a trap. */

export function ScopeExit({
  label,
  onExit,
  color,
  className,
  compact,
  iconOnly,
}: {
  compact?: boolean;
  /** the room's own title stands elsewhere; the way back is just the arrow */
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
      className={`scope-exit flex items-center gap-1.5 rounded-full border bg-background/75 py-1 pl-2.5 pr-3.5 text-xs backdrop-blur-sm transition-transform active:scale-95 ${className ?? ""}`}
      style={color ? { borderColor: `color-mix(in srgb, ${color} 50%, transparent)`, color } : undefined}
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span className={`truncate ${iconOnly ? "sr-only" : ""} ${compact ? "hidden max-w-[22vw] min-[480px]:inline" : "max-w-[40vw]"}`}>{label}</span>
    </button>
  );
}

export function CrystalOverlayToggle({ scope, className }: { scope: string; className?: string }) {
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
      title={crystal ? t("Normal view") : t("Crystal view")}
      /* a tap sets this scope AND the global default; the scope keeps its own word after */
      onClick={() => {
        const next = crystal ? "normal" : "crystal";
        setScope(scope, next);
        setGlobal(next);
      }}
      className={`scope-exit flex items-center justify-center rounded-full border border-white/20 bg-black/40 text-white/80 backdrop-blur-sm ${className ?? ""}`}
    >
      {crystal ? <Layers className="h-4 w-4" aria-hidden="true" /> : <Gem className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
