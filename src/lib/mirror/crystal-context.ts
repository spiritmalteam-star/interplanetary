"use client";

import { createContext, useContext } from "react";
import type { KitId } from "@/lib/mirror/crystal-kit";

/* WHICH CRYSTAL THE ROOM STANDS IN — null outside a crystal. The workplaces read it to
   stand in their own crystalline form (no old header, rail or paper) instead of being
   skinned. The provider is always present, so wearing or leaving a kit never remounts a room. */
export const CrystalKitContext = createContext<KitId | null>(null);
export const useCrystalKit = () => useContext(CrystalKitContext);
