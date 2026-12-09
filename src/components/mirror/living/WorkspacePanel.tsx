"use client";

/* ------------------------------------------------------------------ */
/*  THE WORKSPACE TAB — a door of the house grown as a ground of its   */
/*  own on the map, opening as one compact tab over the walk.          */
/*                                                                     */
/*      ┌──────────────────────────────────────────────┐              */
/*      │ ◈ Music · WORKSPACE            ⛶        ✕   │              */
/*      │ ──────────────────────────────────────────── │              */
/*      │  the room itself, living inside the tab      │              */
/*      │  (the Light Codes chamber, the Library,      │              */
/*      │   the Book's atelier, the Forge)             │              */
/*      └──────────────────────────────────────────────┘              */
/*                                                                     */
/*  One touch on a door in the top control grows a new line from the   */
/*  heart of the map and opens THIS tab instead of a chat: the real    */
/*  room embedded whole, compact by default, one hand (or a double     */
/*  touch on the tab's own brow) zooming it to the full screen and     */
/*  back. The map stays mounted beneath; the room keeps every word     */
/*  it earned while it lived in the tab.                               */
/* ------------------------------------------------------------------ */

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Hammer,
  Maximize2,
  Minimize2,
  Music2,
  ScrollText,
  X,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CREATION_ACCENTS } from "@/lib/navigator-graph";
import { AkashicView } from "../AkashicView";
import { DreamBookView } from "../DreamBookView";
import { LightCodesView } from "../LightCodesView";
import { InventView } from "../InventView";

export type WorkspaceKind = "music" | "book" | "akashic" | "invent";

const WS_ICONS: Record<WorkspaceKind, LucideIcon> = {
  music: Music2,
  book: BookOpen,
  akashic: ScrollText,
  invent: Hammer,
};

const WS_LABELS: Record<WorkspaceKind, string> = {
  music: "Music",
  book: "Book",
  akashic: "Akashic",
  invent: "Invent",
};

export function isWorkspaceKind(k: unknown): k is WorkspaceKind {
  return k === "music" || k === "book" || k === "akashic" || k === "invent";
}

export function WorkspacePanel({
  kind,
  onClose,
  testIdPrefix,
}: {
  kind: WorkspaceKind;
  onClose: () => void;
  testIdPrefix: string;
}) {
  const t = useT();
  const [full, setFull] = useState(false);

  /* Escape lays the tab down; the room's own back hand (the store's
     exit functions announce it) closes the tab the same way */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onRoomExit = () => onClose();
    window.addEventListener("keydown", onKey);
    window.addEventListener("nav:workspace-close", onRoomExit);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("nav:workspace-close", onRoomExit);
    };
  }, [onClose]);

  const Icon = WS_ICONS[kind];
  const accent = CREATION_ACCENTS[kind];

  const toggleFull = useCallback(() => setFull((v) => !v), []);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.985 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      data-testid={`${testIdPrefix}-workspace`}
      data-full={full || undefined}
      role="dialog"
      aria-label={t(WS_LABELS[kind])}
      className={cn(
        "absolute flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-background/97 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] backdrop-blur-md",
        full
          ? "inset-0 z-50 rounded-none sm:inset-2 sm:rounded-2xl"
          : "z-40 h-[min(74vh,700px)] w-[min(800px,calc(100vw-1.5rem))] rounded-2xl"
      )}
      style={
        !full
          ? {
              top: "calc(max(0.5rem, env(safe-area-inset-top)) + 3.25rem)",
              right: "max(0.5rem, env(safe-area-inset-right))",
              borderColor: `color-mix(in srgb, ${accent} 24%, var(--hairline))`,
            }
          : { borderColor: `color-mix(in srgb, ${accent} 24%, var(--hairline))` }
      }
    >
      {/* the tab's own brow — the house's door, the zoom, the way out */}
      <div
        onDoubleClick={toggleFull}
        className="flex shrink-0 items-center gap-2.5 border-b px-3 py-2"
        style={{
          borderColor: `color-mix(in srgb, ${accent} 16%, var(--hairline))`,
          background: `linear-gradient(168deg, color-mix(in srgb, ${accent} 7%, transparent) 0%, transparent 70%)`,
        }}
      >
        <span
          className="flex size-6 shrink-0 items-center justify-center rounded-lg"
          style={{ background: `color-mix(in srgb, ${accent} 13%, transparent)` }}
        >
          <Icon className="size-3.5" style={{ color: accent }} aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="mono-label text-[7px] uppercase tracking-[0.2em] text-muted-foreground/80">
            {t("Workspace")}
          </span>
          <span className="truncate text-[12.5px] font-medium tracking-wide text-foreground">
            {t(WS_LABELS[kind])}
          </span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={toggleFull}
            aria-pressed={full}
            aria-label={t("Fullscreen")}
            title={t("Fullscreen")}
            data-testid={`${testIdPrefix}-workspace-full`}
            className="focus-glow flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground"
          >
            {full ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close")}
            title={t("Close")}
            data-testid={`${testIdPrefix}-workspace-close`}
            className="focus-glow flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </span>
      </div>

      {/* the room itself — whole, alive, compact until zoomed */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {kind === "music" && <LightCodesView />}
        {kind === "book" && <DreamBookView />}
        {kind === "akashic" && <AkashicView />}
        {kind === "invent" && <InventView />}
      </div>
    </motion.div>
  );
}
