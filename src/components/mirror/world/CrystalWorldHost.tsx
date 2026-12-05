"use client";

/* THE WORLD'S HOST — the crystal world around the room's own, existing engine. The jewels open the engine's real chambers; Back lays the
   world down (the mosaic returns); nothing of the engine is rebuilt here. */

import { useState, type ReactNode } from "react";
import { CrystalWorld } from "./CrystalWorld";
import { ParticleX, type PxPlace } from "../ParticleX";
import { EvolveMed, type EmPlace } from "../EvolveMed";
import type { CrystalWorldDef } from "@/lib/mirror/crystal-worlds";

export default function CrystalWorldHost({ def, onBack, controls }: { def: CrystalWorldDef; onBack: () => void; controls: ReactNode }) {
  const [place, setPlace] = useState<string>("chat");
  let body: ReactNode = null;
  if (def.id === "particlex") body = <ParticleX embedded place={place as PxPlace} onPlace={(p) => setPlace(p)} />;
  else if (def.id === "evolvemed") body = <EvolveMed embedded place={place as EmPlace} onPlace={(p) => setPlace(p)} />;
  if (!body) return null;
  return (
    <CrystalWorld def={def} active={place} onPick={setPlace} onBack={onBack} controls={controls}>
      {body}
    </CrystalWorld>
  );
}
