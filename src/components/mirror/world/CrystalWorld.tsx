"use client";

/* THE CRYSTAL WORLD SHELL — one continuous crystal rim over the whole viewport; Back, Configuration, the jewels, the working plate and the
   composer all stand INSIDE it. The jewels are the tool buttons (the art is the button; the words are HTML). The caller supplies the real
   content (the plate) and the real handlers. Decoration is aria-hidden and pointer-events none. */

import { MercuryField } from "./MercuryField";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { worldBg, type CrystalWorldDef } from "@/lib/mirror/crystal-worlds";
import { ArrowLeft } from "lucide-react";

export function CrystalWorld({
  def,
  active,
  onPick,
  onBack,
  controls,
  children,
}: {
  def: CrystalWorldDef;
  active: string;
  onPick: (id: string) => void;
  onBack: () => void;
  /** the room's configuration hand (sound, full screen, crystal view) — stands in the crystal's own corner */
  controls: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const jewel = (j: (typeof def.jewels)[number]) => (
    <button
      key={j.id}
      type="button"
      className="cw-jewel"
      aria-pressed={active === j.id}
      data-testid={`cw-jewel-${j.id}`}
      onClick={() => onPick(j.id)}
    >
      <span className="cw-jewel-label">{t(j.label)}</span>
    </button>
  );
  return (
    <div
      className="crystal-world dark"
      data-testid="crystal-world"
      data-world={def.id}
      role="region"
      aria-label={t(def.title)}
      style={{ ["--cw-base" as string]: def.base, ["--cw-accent" as string]: def.accent, ...worldBg(def.id) }}
    >
      <div className="cw-scene" aria-hidden="true" />
      <MercuryField variant="scene" className="cw-mercury" />
      <div className="cw-grid">
        <header className="cw-head">
          <button type="button" className="cw-hand" onClick={onBack} aria-label={t("Back to the mirror's fragments")} data-testid="cw-back">
            <ArrowLeft className="ch-ico" aria-hidden="true" />
          </button>
          <div className="cw-title">
            {/* the world's emblem, drawn in its own colour (no picture) */}
            <span className="cw-crown ch-emblem" aria-hidden="true">
              <span />
            </span>
            <div className="cw-title-words">
              <h1>{t(def.title)}</h1>
              <p>{t(def.kicker)}</p>
            </div>
          </div>
          <div className="cw-config" data-testid="cw-config">{controls}</div>
        </header>
        <nav className="cw-jewels" aria-label={t(def.title)} data-count={def.jewels.length}>
          {def.jewels.map(jewel)}
        </nav>
        <main className="cw-plate" data-testid="cw-plate">{children}</main>
      </div>
      <div className="cw-rim cw-rim--shared" aria-hidden="true" />
    </div>
  );
}
