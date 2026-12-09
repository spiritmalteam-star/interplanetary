"use client";

import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { ScopeExit } from "@/components/mirror/landing/CrystalChrome";
import type { FragmentDef } from "@/lib/mirror/fragments";

/* ------------------------------------------------------------------ */
/*  THE EMPTY ROOM — what every fragment opens onto after the fresh    */
/*  start (2026-12-09).                                                 */
/*                                                                     */
/*  Each of the fourteen pieces of the mosaic opens ONE thing: this     */
/*  blank crystal room — the fragment's own light, its name, the way    */
/*  back, and an empty field. Nothing lives in it yet. Each room is      */
/*  rebuilt from here, one at a time: put the room's component in      */
/*  `ROOMS` (src/components/fresh/rooms.ts) under the fragment's id and */
/*  it replaces the empty field. See docs/FRESH_START.md.              */
/* ------------------------------------------------------------------ */
export function EmptyRoom({
  frag,
  onBack,
  controls,
  children,
}: {
  frag: FragmentDef;
  onBack: () => void;
  controls?: ReactNode;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <section
      data-testid="empty-room"
      data-fragment={frag.id}
      aria-label={t(frag.label)}
      className="absolute inset-0 z-[7] flex flex-col overflow-hidden bg-[#0a0912]"
      style={{
        background: `radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, ${frag.accent} 14%, #0a0912), #0a0912 62%), linear-gradient(158deg, color-mix(in srgb, ${frag.accent} 8%, transparent), transparent 46%, color-mix(in srgb, ${frag.second} 8%, transparent))`,
      }}
    >
      <header
        className="flex min-h-12 items-center gap-2 px-2"
        style={{ paddingTop: "max(0.375rem, env(safe-area-inset-top))" }}
      >
        <div data-testid="fragment-back" className="min-w-0">
          <ScopeExit label={t(frag.label)} onExit={onBack} color={frag.accent} compact />
        </div>
        <h1 className="sr-only">{t(frag.label)}</h1>
        <div className="ml-auto flex shrink-0 items-center gap-2">{controls}</div>
      </header>
      {/* the empty field — flex:1, min-height:0, ready for the room that will live here */}
      <div data-testid="empty-room-field" className="relative min-h-0 flex-1">
        {children}
      </div>
    </section>
  );
}
