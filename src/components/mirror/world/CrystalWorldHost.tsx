"use client";

/* THE WORLD'S HOST — the crystal world around the room's own, existing engine. The jewels open the engine's real chambers; Back lays the
   world down (the mosaic returns); nothing of the engine is rebuilt here. */

import { useState, type ReactNode } from "react";
import { CrystalWorld } from "./CrystalWorld";
import { ParticleX, type PxPlace } from "../ParticleX";
import type { CrystalWorldDef } from "@/lib/mirror/crystal-worlds";

export default function CrystalWorldHost({ def, onBack, controls }: { def: CrystalWorldDef; onBack: () => void; controls: ReactNode }) {
  const [place, setPlace] = useState<PxPlace>("chat");
  if (def.id !== "particlex") return null;
  return (
    <CrystalWorld def={def} active={place} onPick={(id) => setPlace(id as PxPlace)} onBack={onBack} controls={controls}>
      <ParticleX embedded place={place} onPlace={setPlace} />
    </CrystalWorld>
  );
}
