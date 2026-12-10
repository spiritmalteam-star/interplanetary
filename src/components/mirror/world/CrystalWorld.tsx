"use client";

/* THE CRYSTAL WORLD SHELL — one continuous crystal rim over the whole viewport; Back, Configuration, the jewels, the working plate and the
   composer all stand INSIDE it. The jewels are the tool buttons (the art is the button; the words are HTML). The caller supplies the real
   content (the plate) and the real handlers. Decoration is aria-hidden and pointer-events none. */

import { MercuryField } from "./MercuryField";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { sharedArt, worldArt, worldBg, type CrystalWorldDef } from "@/lib/mirror/crystal-worlds";

/* THE WORLD'S OWN CONTROL SKINS — the Compact Crystal kit's per-category action / input / toggle skins (shared defaults stay on :root) */
const CX_DIR: Record<string, string> = { healing: "healx", particlex: "particlex", evolvemed: "evolvemed", system: "system" };
function cxSkins(id: string): Record<string, string> {
  const d = CX_DIR[id];
  if (!d) return {};
  const u = (f: string) => `url(/crystal-world/ui/${d}/${f}.webp)`;
  return { "--cx-action": u("action"), "--cx-input": u("input-night"), "--cx-toggle-on": u("toggle-on"), "--cx-toggle-off": u("toggle-off") };
}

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
      style={{ aspectRatio: `${j.w} / ${j.h}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={worldArt(def, j.art)} alt="" aria-hidden="true" draggable={false} width={j.w} height={j.h} loading="eager" decoding="async" />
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
      style={{ ...cxSkins(def.id), ["--cw-base" as string]: def.base, ["--cw-accent" as string]: def.accent, ["--cw-input" as string]: `url(${worldArt(def, "input-rim.webp")})`, ...worldBg(def.id) }}
    >
      <div className="cw-scene" aria-hidden="true" />
      <MercuryField variant="scene" className="cw-mercury" />
      <div className="cw-grid">
        <header className="cw-head">
          <button type="button" className="cw-hand" onClick={onBack} aria-label={t("Back to the mirror's fragments")} data-testid="cw-back">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={"/crystal-world/final/nav/back.webp"} alt="" aria-hidden="true" draggable={false} />
          </button>
          <div className="cw-title">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={worldArt(def, def.crown.file)} alt="" aria-hidden="true" draggable={false} className="cw-crown" />
            <div className="cw-title-words">
              <h1>{t(def.title)}</h1>
              <p>{t(def.kicker)}</p>
            </div>
          </div>
          <div className="cw-config" data-testid="cw-config">{controls}</div>
        </header>
        <nav className="cw-jewels" aria-label={t(def.title)} data-count={def.jewels.length}>
          {def.jewels.map(jewel)}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cw-spire" src={sharedArt("right-spire.webp")} alt="" aria-hidden="true" draggable={false} />
        </nav>
        <main className="cw-plate" data-testid="cw-plate">{children}</main>
      </div>
      <div className="cw-rim cw-rim--shared" aria-hidden="true" />
    </div>
  );
}
