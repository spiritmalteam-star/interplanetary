/* THE CRYSTAL HALL — the central Mirror's three backgrounds (founder, 2026-12-12) and where the Orb floats in each.

   Each picture is drawn with object-fit: cover, centred. From the screen's size we know exactly how the picture is scaled and
   cropped, so the Orb can stand on the same spot of the picture on every screen: centred in the light beam, floating just above the
   platform. Numbers are in the picture's own pixels, measured from the images (the platform's top disk and its faceted side). */

export type HallKey = "wide" | "square" | "tall";

export interface Hall {
  src: string;
  /** the darker hall: the same picture's night (same composition, so the same geometry) */
  dark: string;
  w: number;
  h: number;
  /** the Orb's centre and diameter */
  cx: number;
  cy: number;
  d: number;
  /** the platform's top edge and its lower edge (end of the facets) */
  platTop: number;
  platBottom: number;
}

export const HALLS: Record<HallKey, Hall> = {
  wide: { src: "/chamber/hall-wide.webp", dark: "/chamber/hall-wide-dark.webp", w: 1672, h: 941, cx: 836, cy: 470, d: 370, platTop: 700, platBottom: 815 },
  square: { src: "/chamber/hall-square.webp", dark: "/chamber/hall-square-dark.webp", w: 1448, h: 1086, cx: 724, cy: 525, d: 390, platTop: 765, platBottom: 880 },
  tall: { src: "/chamber/hall-tall.webp", dark: "/chamber/hall-tall-dark.webp", w: 941, h: 1672, cx: 470, cy: 790, d: 430, platTop: 1050, platBottom: 1195 },
};

/** the same choice the <picture> makes with its media queries: wide from 3:2, the 4:3 picture from 21:20, the tall one below */
export const HALL_MEDIA = { wide: "(min-aspect-ratio: 3/2)", square: "(min-aspect-ratio: 21/20)" } as const;

export function pickHall(width: number, height: number): HallKey {
  const a = width / Math.max(1, height);
  if (a >= 1.5) return "wide";
  if (a >= 1.05) return "square";
  return "tall";
}

export interface HallLayout {
  hall: HallKey;
  orbX: number;
  orbY: number;
  orbD: number;
  platTop: number;
  platBottom: number;
}

/** where the Orb and the platform land on a screen of this size (pixels, from the chamber's top-left) */
export function hallLayout(width: number, height: number): HallLayout {
  const hall = pickHall(width, height);
  const g = HALLS[hall];
  const s = Math.max(width / g.w, height / g.h);
  const ox = (width - g.w * s) / 2;
  const oy = (height - g.h * s) / 2;
  return {
    hall,
    orbX: Math.round(ox + g.cx * s),
    orbY: Math.round(oy + g.cy * s),
    orbD: Math.round(g.d * s),
    platTop: Math.round(oy + g.platTop * s),
    platBottom: Math.round(oy + g.platBottom * s),
  };
}

/** "side": the chat stands at the right, beside the centred Orb (wide enough screens) · "stack": the chat sits on the floor below the
    platform (phones, portrait tablets, narrow windows) */
export function hallMode(width: number, height: number): "side" | "stack" {
  const a = width / Math.max(1, height);
  if (a >= 1.05 && width >= 960) return "side";
  if (a >= 1.6 && height < 560) return "side"; // a phone on its side: no floor left below the platform
  return "stack";
}
