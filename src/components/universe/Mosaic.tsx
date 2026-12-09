import "./universe.css";
import Link from "next/link";
import { LIST_ENTRIES, MOSAIC_PIECES } from "@/lib/universe";
import { Corner } from "./Corner";

/* THE MIRROR MOSAIC — the entrance (founder-directives §1). One 3:2 canvas, contained and never
   cropped; every traced piece is a native link whose hit region is its polygon (clip-path);
   seams are inert art beneath. A native list of every category stands below on every device. */

const A = "/reflectme/mosaic";
const frontOrder = (id: string) => (id === "mirror" ? 3 : id === "mirror-os" ? 1 : 2);

export function Mosaic() {
  return (
    <main className="rm-home" data-testid="fragments-mosaic">
      <header className="rm-home-head">
        <h1 className="rm-home-title">The Mirror Entity</h1>
        <p className="rm-home-sub">A living mirror for reflection, creativity, and a shifting Earth.</p>
        <Corner />
      </header>

      <div className="rm-canvas-wrap">
        <div className="rm-canvas" role="group" aria-label="The Mirror Mosaic">
          <img className="rm-seams" src={`${A}/seams.webp`} alt="" aria-hidden="true" draggable={false} fetchPriority="high" />
          {MOSAIC_PIECES.map((f) => {
            const [bx, by, bw, bh] = f.box!;
            const clip = f.polygon!.map(([x, y]) => `${(((x - bx) / bw) * 100).toFixed(2)}% ${(((y - by) / bh) * 100).toFixed(2)}%`).join(",");
            return (
              <Link
                key={f.id}
                href={f.route}
                className="rm-piece"
                data-testid={`fragment-${f.id}`}
                aria-label={`${f.label} — ${f.description}`}
                style={{ left: `${bx * 100}%`, top: `${by * 100}%`, width: `${bw * 100}%`, height: `${bh * 100}%`, zIndex: frontOrder(f.id), clipPath: `polygon(${clip})` }}
              >
                <img src={`${A}/${f.id}.webp`} alt="" aria-hidden="true" draggable={false} loading={f.id === "mirror" ? "eager" : "lazy"} />
              </Link>
            );
          })}
        </div>
      </div>

      <nav className="rm-list" aria-label="All rooms" data-testid="mosaic-list">
        <ul>
          {LIST_ENTRIES.map((f) => (
            <li key={f.id}>
              <Link href={f.route} className="rm-card" data-testid={`list-${f.id}`}>
                <img src={`/reflectme/mobile/${f.id}.webp`} alt="" aria-hidden="true" width={320} height={176} loading="lazy" draggable={false} />
                <span className="rm-card-t">{f.label}</span>
                <span className="rm-card-d">{f.description}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="rm-foot">
          <Link href="/about">About</Link> · <Link href="/?landing=1">The long introduction</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link>
        </p>
      </nav>
    </main>
  );
}
