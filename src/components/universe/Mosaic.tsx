import "./universe.css";
import Link from "next/link";
import type { CSSProperties } from "react";
import { MOSAIC_PIECES } from "@/lib/universe";
import { isOpen } from "@/lib/universe/flags";
import { Corner } from "./Corner";

/* THE LIVING MOSAIC — the entrance (founder-directives §1, corrected 2026-12-09).
   Nothing but the artwork: independent crystalline PNG fragments assembled over the inert seam
   art into the original composition, filling the viewport (contained, never cropped or stretched).
   Each fragment is a native link whose hit region is its traced polygon. The centre opens the
   Mirror; every other fragment opens its world. Profile and Gathering are two small jewels;
   InDream (no traced piece in the original) is a small moon jewel. No cards, no landing copy. */

const A = "/reflectme/mosaic";
/* portrait phones and tablets recompose the SAME fragments into a tall arrangement (two columns, the Mirror in the middle);
   the landscape canvas is the original composition. Mirror OS only aliases the Mirror, so it stands down in the tall arrangement. */
const STACK_ORDER: Record<string, number> = { interplanetary: 1, manifest: 2, invent: 3, aether: 4, healx: 5, quantum: 6, mirror: 7, particlex: 8, hyperx: 9, evolvemed: 10, books: 11, atelier: 12, akashic: 13 };
const sideOf = (id: string) => { const o = STACK_ORDER[id] ?? 0; return (o < 7 ? o % 2 === 1 : o % 2 === 0) ? "start" : "end"; };
const front = (id: string) => (id === "mirror" ? 3 : id === "mirror-os" ? 1 : 2);

export function Mosaic() {
  return (
    <main className="rm-home" data-testid="fragments-mosaic">
      <h1 className="sr-only">ReflectMe — The Mirror of Coherence Intelligence</h1>
      <div className="rm-canvas" role="group" aria-label="The Mirror Mosaic">
        <img className="rm-seams" src={`${A}/seams.webp`} alt="" aria-hidden="true" draggable={false} fetchPriority="high" />
        {MOSAIC_PIECES.map((f) => {
          const [bx, by, bw, bh] = f.box!;
          const clip = f.polygon!.map(([x, y]) => `${(((x - bx) / bw) * 100).toFixed(2)}% ${(((y - by) / bh) * 100).toFixed(2)}%`).join(",");
          const open = isOpen(f.room);
          const common = {
            className: open ? "rm-piece" : "rm-piece rm-sealed",
            "data-testid": `fragment-${f.id}`,
            style: { "--l": `${bx * 100}%`, "--t": `${by * 100}%`, "--w": `${bw * 100}%`, "--h": `${bh * 100}%`, "--A": ((bw * 1536) / (bh * 1024)).toFixed(4), "--o": STACK_ORDER[f.id] ?? 0, "--side": sideOf(f.id), zIndex: front(f.id), clipPath: `polygon(${clip})` } as CSSProperties,
          };
          const art = <img src={`${A}/${f.id}.webp`} alt="" aria-hidden="true" draggable={false} loading={f.id === "mirror" ? "eager" : "lazy"} />;
          return open ? (
            <Link key={f.id} href={f.route} aria-label={`${f.label} — ${f.description}`} {...common}>{art}</Link>
          ) : (
            <div key={f.id} role="img" aria-label={`${f.label} — opening soon`} {...common}>{art}</div>
          );
        })}
      </div>
      {isOpen("indream") ? (
        <Link href="/indream" className="rm-moon" data-testid="fragment-indream" aria-label="InDream — dreams and imagination">
          <img src="/reflectme/mobile/indream.webp" alt="" aria-hidden="true" draggable={false} />
        </Link>
      ) : (
        <div className="rm-moon rm-sealed" role="img" aria-label="InDream — opening soon" data-testid="fragment-indream">
          <img src="/reflectme/mobile/indream.webp" alt="" aria-hidden="true" draggable={false} />
        </div>
      )}
      <Corner />
    </main>
  );
}
