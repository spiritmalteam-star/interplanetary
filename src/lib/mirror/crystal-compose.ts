/* THE CRYSTAL COMPOSITIONS — how a workplace is assembled from its own
   pieces, the way the Mirror itself is assembled from its fragments.

   Pure data. Each facet is cut to the exact outline of its kit frame
   (the polygons were traced from the frames' own transparency), and each
   composition has two arrangements — a landscape one and a portrait one
   — so a phone gets a composed crystal, never a cropped desktop image.
   Positions are percentages of the workspace; widths are percentages of
   its width. Facets are centred on their point. */

import { WORKSPACE_BASE } from "@/lib/mirror/crystal-workspaces";
import type { StageKey } from "@/lib/mirror/hyperx-board";

export interface Facet {
  key: StageKey;
  /** kit file stem, e.g. "02-evidence" */
  file: string;
  label: string;
  /** what the facet offers before anything has been asked */
  sub: string;
  /** the frame's own outline, as a CSS polygon() in percent */
  poly: string;
  /** which part of the core's light this facet is cut from */
  bp: string;
  /** [x, y, w, rotation] in the landscape arrangement */
  wide: [number, number, number, number];
  /** [x, y, w, rotation] in the portrait arrangement */
  tall: [number, number, number, number];
}

export interface Composition {
  kit: string;
  core: string;
  wideControl: string;
  ring: string;
  facets: Facet[];
}

const poly = (pts: number[][]) => `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(",")})`;

export const HYPERX_COMPOSITION: Composition = {
  kit: "hyperx",
  core: `${WORKSPACE_BASE}/hyperx/core.webp`,
  wideControl: `${WORKSPACE_BASE}/hyperx/wide-control.webp`,
  ring: `${WORKSPACE_BASE}/hyperx/workspace-overlay.webp`,
  facets: [
    {
      key: "question", file: "01-question", label: "Question", sub: "Sharpen it",
      poly: poly([[1.9, 54.4], [15.9, 3.9], [23.8, 3.9], [85.0, 7.8], [97.8, 45.0], [81.9, 92.2], [19.1, 95.0], [11.6, 94.4]]),
      bp: "0% 0%", wide: [23, 23, 25, -2], tall: [27, 43, 50, -2],
    },
    {
      key: "evidence", file: "02-evidence", label: "Evidence", sub: "What is known",
      poly: poly([[5.9, 17.8], [35.6, 1.7], [87.2, 8.3], [88.1, 8.9], [98.1, 66.1], [74.1, 96.1], [9.4, 88.3], [8.4, 82.2]]),
      bp: "40% 0%", wide: [20, 49, 25, 1.5], tall: [74, 45, 50, 2],
    },
    {
      key: "hypotheses", file: "03-hypotheses", label: "Hypotheses", sub: "Competing ideas",
      poly: poly([[3.8, 7.8], [79.1, 3.9], [89.1, 3.9], [96.9, 19.4], [95.0, 88.9], [77.8, 97.2], [7.8, 93.3], [1.9, 65.0]]),
      bp: "10% 70%", wide: [23, 75, 25, -1.5], tall: [27, 56, 50, 1.5],
    },
    {
      key: "counterarguments", file: "04-counterarguments", label: "Counterarguments", sub: "Strongest objections",
      poly: poly([[2.2, 36.7], [17.8, 2.8], [75.0, 5.6], [96.9, 24.4], [90.6, 75.6], [67.5, 97.2], [11.9, 86.1], [2.8, 43.3]]),
      bp: "100% 10%", wide: [77, 23, 25, 2], tall: [74, 58, 50, -2],
    },
    {
      key: "experiments", file: "05-experiments", label: "Experiments", sub: "Ways to test",
      poly: poly([[7.8, 7.8], [76.9, 2.8], [82.2, 2.8], [95.6, 30.6], [96.9, 35.0], [85.0, 95.0], [20.0, 97.2], [1.9, 67.2]]),
      bp: "60% 60%", wide: [80, 49, 25, -1.5], tall: [27, 69, 50, -1.5],
    },
    {
      key: "trail", file: "06-research-trail", label: "Research trail", sub: "What we found",
      poly: poly([[1.9, 38.3], [7.8, 11.7], [74.1, 3.9], [78.8, 4.4], [95.9, 30.0], [91.2, 81.7], [66.2, 96.1], [4.7, 85.0]]),
      bp: "100% 100%", wide: [77, 75, 25, 1.5], tall: [74, 71, 50, 2],
    },
  ],
};

/** the core's own arrangement: [x, y, w] */
export const CORE_HUB = { wide: [50, 44, 38], tall: [50, 18, 90] } as const;

/** the compact strip: where each of the 7 pieces (core first) rests */
export function compactSlot(index: number, narrow: boolean): { x: number; w: number } {
  // index 0 is the core; 1..6 are the facets
  if (narrow) return { x: 9 + index * 13.5, w: 12.6 };
  return { x: 9 + index * 13.2, w: 12.2 };
}

export const FACET_ASPECT = 0.5625; // the kit frames are 16:9
