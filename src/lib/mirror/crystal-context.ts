"use client";

import { createContext, useContext } from "react";
import type { KitId } from "@/lib/mirror/crystal-kit";

/* WHICH CRYSTAL THE ROOM STANDS IN — null outside a crystal. The workplaces read it to
   stand in their own crystalline form (no old header, rail or paper) instead of being
   skinned. The provider is always present, so wearing or leaving a kit never remounts a room. */
export const CrystalKitContext = createContext<KitId | null>(null);
export const useCrystalKit = () => useContext(CrystalKitContext);

/* THE ROOM'S OWN HOST — the element a room's sheets (contents, settings, confirmations) are laid into, so a
   sheet is a leaf of the crystal itself and never a rectangle floating over the page. Null outside a crystal. */
export const CrystalHostContext = createContext<HTMLElement | null>(null);
export const useCrystalHost = () => useContext(CrystalHostContext);
