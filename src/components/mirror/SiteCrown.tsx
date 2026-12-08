"use client";

import { useTheme } from "next-themes";
import { CircleQuestionMark, Moon, Sparkles, Sun } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

/* ------------------------------------------------------------------ */
/*  THE CROWN'S THREE HANDS — one source for both of their homes.      */
/*                                                                     */
/*  The visitor named each of their places: the Market's violet gem    */
/*  stands at the WEBSITE'S very top right — never atop the chat's     */
/*  own tab row again — and the light's sun/moon hand stands right     */
/*  BEFORE the About question, in that same corner, on every device,   */
/*  in both of the chat's gears.                                       */
/*                                                                     */
/*  Two homes, one component:                                          */
/*    · SITE — the landing threshold's own chrome: a fixed, quiet      */
/*      glass pill at the viewport's top right, floating above the     */
/*      page (never inside the docked portal's frame).                 */
/*    · CROWN — the fullscreen realm's crown corner: the very same     */
/*      three hands at the chamber's true top-right edge, beside the   */
/*      corner's own gear hand (the fullscreen / landing crossing).    */
/* ------------------------------------------------------------------ */

export function CrownMarketHand({
  testIdPrefix,
  compact = false,
}: {
  testIdPrefix: string;
  /** the phone's own dress — the word rests, the gem remains */
  compact?: boolean;
}) {
  const t = useT();
  const openMarket = useMirror((s) => s.openMarket);
  const marketOpen = useMirror((s) => s.marketOpen);
  return (
    <button
      type="button"
      onClick={openMarket}
      aria-haspopup="dialog"
      aria-expanded={marketOpen}
      aria-label={t("Market — the hall of creations")}
      title={t("Market — the hall of creations")}
      data-testid={`${testIdPrefix}-market-hand`}
      className="focus-glow relative flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-full border border-transparent px-2.5 font-medium text-[#f3e8ff] shadow-[0_0_0_1px_rgba(216,180,254,0.35),0_2px_14px_-4px_rgba(168,85,247,0.55)] transition-all duration-300 after:absolute after:-inset-2 after:rounded-full after:content-[''] hover:shadow-[0_0_0_1px_rgba(216,180,254,0.6),0_4px_20px_-4px_rgba(168,85,247,0.8)] hover:brightness-110"
      style={{
        background:
          "linear-gradient(120deg, #4c1d95 0%, #7e22ce 45%, #a855f7 78%, #d8b571 130%)",
      }}
    >
      <Sparkles className="size-3" aria-hidden="true" />
      {/* THE PHONE'S OWN GEM — narrow gears keep the word unspoken:
          the violet gem alone carries the Market's name (its title
          and its aria-label still speak it). */}
      <span
        className={cn(
          "mono-label whitespace-nowrap text-[10px] uppercase tracking-[0.14em]",
          compact ? "hidden sm:inline" : "inline"
        )}
      >
        {t("Market")}
      </span>
    </button>
  );
}

export function CrownLightHand({ testIdPrefix }: { testIdPrefix: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const toggle = () => {
    const root = document.documentElement;
    root.classList.add("theme-anim");
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
    window.setTimeout(() => root.classList.remove("theme-anim"), 560);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle between deep space and daylight laboratory"
      title="Toggle theme"
      data-testid={`${testIdPrefix}-light-hand`}
      className="focus-glow group flex size-7 shrink-0 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
    >
      {/* CSS-driven swap avoids hydration mismatch and effect state */}
      <Sun
        className="hidden size-3.5 transition-transform duration-500 group-hover:rotate-45 dark:block"
        aria-hidden="true"
      />
      <Moon
        className="size-3.5 transition-transform duration-500 group-hover:-rotate-12 dark:hidden"
        aria-hidden="true"
      />
    </button>
  );
}

export function CrownAboutHand({ testIdPrefix }: { testIdPrefix: string }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => useMirror.getState().openTour()}
      aria-haspopup="dialog"
      aria-label={t("About Us")}
      title={t("About Us — our purpose, the Mirror Entity, and how we hold your data")}
      data-testid={`${testIdPrefix}-about-question`}
      className="focus-glow flex size-7 shrink-0 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
    >
      <CircleQuestionMark className="size-3.5" aria-hidden="true" />
    </button>
  );
}

/* THE THREE HANDS IN THEIR ORDER — Market · light · About: the light
   always stands before the question (the visitor named the order). */
export function SiteCrownHands({
  testIdPrefix,
  compact = false,
}: {
  testIdPrefix: string;
  compact?: boolean;
}) {
  return (
    <>
      <CrownMarketHand testIdPrefix={testIdPrefix} compact={compact} />
      <CrownLightHand testIdPrefix={testIdPrefix} />
      <CrownAboutHand testIdPrefix={testIdPrefix} />
    </>
  );
}

/* THE WEBSITE'S OWN CORNER — the three hands at the viewport's very
   top right, on the threshold's own chrome: a quiet glass pill that
   reads over any sky, never inside the chat's frame. */
export function SiteCrown() {
  return (
    <div
      data-testid="site-crown"
      className="pointer-events-auto fixed z-40 flex items-center gap-1 rounded-full border bg-background/70 p-1 shadow-[0_10px_34px_-18px_rgba(0,0,0,0.6)] backdrop-blur-md"
      style={{
        top: "max(0.6rem, env(safe-area-inset-top))",
        right: "max(0.75rem, env(safe-area-inset-right))",
        borderColor:
          "color-mix(in srgb, var(--hairline) 80%, transparent)",
      }}
    >
      {/* THE PHONE'S OWN DRESS — the narrow threshold keeps the gem's
          word unspoken (the violet gem alone names the Market); the
          desk wears the full pill. */}
      <SiteCrownHands testIdPrefix="site-crown" compact />
    </div>
  );
}

/* THE REALM'S OWN CROWN CORNER — the fullscreen gear carries the very
   same three hands at the chamber's true top-right edge (beside the
   corner's gear hand when one stands there). */
export function RealmCrownCorner({
  testIdPrefix,
  withCornerGear,
}: {
  testIdPrefix: string;
  /** the corner's own fullscreen/landing hand stands beside — leave
      it its room at the extreme edge */
  withCornerGear: boolean;
}) {
  const style: CSSProperties = {
    top: "max(0.5rem, env(safe-area-inset-top))",
    right: withCornerGear
      ? "calc(max(0.75rem, env(safe-area-inset-right)) + 2.5rem)"
      : "max(0.75rem, env(safe-area-inset-right))",
  };
  return (
    <div
      data-testid={`${testIdPrefix}-crown-corner`}
      className="absolute z-40 flex items-center gap-1.5"
      style={style}
    >
      <SiteCrownHands testIdPrefix={testIdPrefix} compact />
    </div>
  );
}
