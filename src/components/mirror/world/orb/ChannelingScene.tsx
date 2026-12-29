"use client";

/* THE CHANNELING SCENES (founder, 2026-12-29: "cute animations that replace those 3 dots… spiritual, positive, smooth… for example at
   music a different person meditating or doing yoga or aikido"). While a Mirror gathers its first words, a small being of light keeps
   the visitor company, each Mirror with its own practice.
   Loaded after the hall, on its own (never in the first paint); drawn once as SVG, moved by CSS alone — no timers, no canvas.
   The colours come from the Mirror itself (--mm-a); motion rests with reduced motion, the light look and hidden pages. */

import { useState, type CSSProperties, type ReactNode } from "react";
import type { MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import "./channeling-scene.css";

export type SceneKey = MiniMirrorKey | "mirror";

/** the point (in the drawing's own units) a part turns or grows around, and when it starts */
const at = (x: number, y: number, delay = 0, dur?: number): CSSProperties => ({ transformOrigin: `${x}px ${y}px`, animationDelay: `${delay}s`, ...(dur ? { animationDuration: `${dur}s` } : {}) });

type Hair = "bun" | "long" | "short";
function Head({ x = 80, y = 44, hair = "bun" }: { x?: number; y?: number; hair?: Hair }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {hair === "bun" && <circle className="cs-deep" cy="-15" r="5.5" />}
      {hair === "long" && <path className="cs-deep" d="M-13 0C-15 -18 15 -18 13 0C14 9 17 14 13 19C8 15 -8 15 -13 19C-17 14 -14 9 -13 0Z" />}
      <circle className="cs-skin" r="12" />
      <path className="cs-deep" d={hair === "short" ? "M-12 -1C-14 -17 14 -17 12 -1C8 -8 -2 -9 -12 -1Z" : "M-12 -1C-12 -16 12 -16 12 -1C7 -6 3 -9 0 -9C-3 -9 -7 -6 -12 -1Z"} />
      <path className="cs-face" d="M-7 2q2.3 2.4 4.6 0M2.4 2q2.3 2.4 4.6 0M-2 6.6q2 1.7 4 0" />
      <circle className="cs-blush" cx="-7.6" cy="5.4" r="1.9" />
      <circle className="cs-blush" cx="7.6" cy="5.4" r="1.9" />
    </g>
  );
}

const ARMS = {
  knees: "M69 65Q55 76 54 91M91 65Q105 76 106 91",
  heart: "M69 65Q58 82 78 78M91 65Q102 82 82 78",
  open: "M69 65Q50 66 43 50M91 65Q110 66 117 50",
  up: "M70 64Q48 44 76 18M90 64Q112 44 84 18",
  book: "M69 65Q58 80 70 85M91 65Q102 80 90 85",
};
/** a full circle of light with one bright arc travelling along it */
function Orbit({ cy, rx, ry, tilt = 0, back }: { cy: number; rx: number; ry: number; tilt?: number; back?: boolean }) {
  return (
    <g transform={`rotate(${tilt} 80 ${cy})`}>
      <ellipse className="cs-line cs-path" cx="80" cy={cy} rx={rx} ry={ry} />
      <ellipse className={`cs-line cs-flow${back ? " cs-back" : ""}`} cx="80" cy={cy} rx={rx} ry={ry} pathLength={100} />
    </g>
  );
}

/** seated in lotus */
function Lotus({ arms = "knees", hair, children }: { arms?: keyof typeof ARMS; hair?: Hair; children?: ReactNode }) {
  return (
    <g className="cs-breathe" style={at(80, 106)}>
      {arms === "up" && <path className="cs-arm" d={ARMS.up} />}
      <path className="cs-robe" d="M80 56C69 56 66 65 66 77V101H94V77C94 65 91 56 80 56Z" />
      <path className="cs-leg" d="M91 94Q110 93 110 99Q104 106 68 102M69 94Q50 93 50 99Q56 106 92 102" />
      <Head hair={hair} />
      {arms !== "up" && <path className="cs-arm" d={ARMS[arms]} />}
      {children}
    </g>
  );
}

/** a yoga tree, hands joined above */
function Tree({ hair }: { hair?: Hair }) {
  return (
    <g className="cs-sway" style={at(80, 114)}>
      <path className="cs-arm" d="M73 53Q55 32 78 12M87 53Q105 32 82 12" />
      <path className="cs-leg" d="M80 78V112M82 78Q104 84 98 91Q92 97 83 95" />
      <path className="cs-robe" d="M80 47C71 47 70 54 70 62L71 82H89L90 62C90 54 89 47 80 47Z" />
      <Head y={35} hair={hair} />
    </g>
  );
}

/** aikido: the wide skirt, the turning arms, the circle that meets every force */
function Aikido() {
  return (
    <>
      <Orbit cy={74} rx={60} ry={17} />
      <g className="cs-turn" style={at(80, 110)}>
        <path className="cs-deep" d="M70 74L47 111Q63 114 80 108Q97 114 113 111L90 74Z" />
        <path className="cs-robe" d="M80 47C71 47 69 54 69 62V78H91V62C91 54 89 47 80 47Z" />
        <path className="cs-face" d="M73 48L80 60L87 48" />
        <g className="cs-sweep" style={at(80, 56)}>
          <path className="cs-arm" d="M72 54Q52 60 36 46M88 54Q108 62 124 54" />
        </g>
        <Head y={35} hair="short" />
      </g>
    </>
  );
}

const Sparks = ({ points, className = "cs-rise" }: { points: [number, number][]; className?: string }) => (
  <>
    {points.map(([x, y], i) => (
      <path key={i} className={`cs-star ${className}`} style={at(x, y, -i * 0.7)} d={`M${x} ${y - 4}Q${x} ${y} ${x + 4} ${y}Q${x} ${y} ${x} ${y + 4}Q${x} ${y} ${x - 4} ${y}Q${x} ${y} ${x} ${y - 4}Z`} />
    ))}
  </>
);

/** the Aether's three companions take turns; each wait begins with another one */
function Aether({ turn }: { turn: number }) {
  const [first] = useState(turn % 3);
  const people = [
    <Lotus key="m" arms="knees" hair="long" />,
    <Tree key="y" hair="bun" />,
    <Aikido key="a" />,
  ];
  return (
    <>
      {[0, 1, 2].map((i) => (
        <path key={i} className="cs-line cs-wave" style={at(80, 74, -i * 1.1)} d={`M${8 + i * 4} ${66 + i * 9}q12 -14 24 0t24 0t24 0t24 0t24 0t24 0`} />
      ))}
      {people.map((p, i) => (
        <g key={i} className="cs-guest" data-first={i === first || undefined} style={{ animationDelay: `${((i - first + 3) % 3) * 6 - 0.6}s` }}>
          {p}
        </g>
      ))}
      {[[30, 60], [128, 66], [118, 34]].map(([x, y], i) => (
        <path key={x} className="cs-note cs-rise" style={at(x, y, -i * 1.1)} d={`M${x} ${y}v-13l8 -2v13M${x} ${y}a3 2.4 0 1 1 -.1 -.1M${x + 8} ${y - 2}a3 2.4 0 1 1 -.1 -.1`} />
      ))}
    </>
  );
}

const SCENES: Record<SceneKey, (p: { turn: number }) => ReactNode> = {
  /* the central Mirror: one who sits above still water, and the reflection breathing back */
  mirror: () => (
    <>
      <circle className="cs-line cs-pulse" cx="80" cy="46" r="27" style={at(80, 46)} />
      <g transform="translate(0 -12)">
        <Lotus arms="heart" />
      </g>
      <g transform="matrix(1 0 0 -.42 0 139)" opacity=".28">
        <Lotus arms="heart" />
      </g>
      {[0, 1].map((i) => (
        <ellipse key={i} className="cs-line cs-ripple" cx="80" cy="98" rx="52" ry="7" style={at(80, 98, -i * 1.6)} />
      ))}
    </>
  ),
  aether: Aether,
  /* the idea lights above a quiet mind, its wheels turning like a halo */
  invent: () => (
    <>
      <circle className="cs-line cs-spin" cx="80" cy="44" r="31" strokeDasharray="5 6.36" style={{ ...at(80, 44), strokeWidth: 6 }} />
      <circle className="cs-line cs-spin cs-back" cx="122" cy="73" r="12" strokeDasharray="4 5.42" style={{ ...at(122, 73), strokeWidth: 5 }} />
      <Lotus arms="heart" hair="short" />
      <g className="cs-pulse" style={at(80, 14)}>
        <path className="cs-glow" d="M80 3a9.5 9.5 0 0 1 5 17v4h-10v-4a9.5 9.5 0 0 1 5 -17Z" />
      </g>
      <Sparks points={[[60, 18], [102, 20], [30, 70]]} />
    </>
  ),
  /* the sun salutation: arms open, the day rises */
  manifest: () => (
    <>
      <g className="cs-dawn">
        <circle className="cs-glow" cx="80" cy="66" r="29" opacity=".85" />
        <circle className="cs-line cs-spin" cx="80" cy="66" r="41" strokeDasharray="2.5 18.97" style={{ ...at(80, 66), strokeWidth: 9 }} />
      </g>
      <g className="cs-breathe" style={at(80, 112)}>
        <path className="cs-leg" d="M76 80V111M84 80V111" />
        <path className="cs-robe" d="M80 49C71 49 70 56 70 64L67 92H93L90 64C90 56 89 49 80 49Z" />
        <g className="cs-lift" style={at(72, 56)}><path className="cs-arm" d="M73 55Q56 46 50 24" /></g>
        <g className="cs-lift cs-back" style={at(88, 56)}><path className="cs-arm" d="M87 55Q104 46 110 24" /></g>
        <Head y={37} hair="bun" />
      </g>
    </>
  ),
  /* hands on the heart, a lotus opening beneath */
  healx: () => (
    <>
      {[-64, -38, 38, 64].map((r, i) => (
        <g key={r} transform={`rotate(${r} 80 108)`}>
          <path className="cs-petal cs-pulse" style={at(80, 108, -i * 0.25)} d="M80 108C68 92 70 74 80 62C90 74 92 92 80 108Z" />
        </g>
      ))}
      <Lotus arms="heart" hair="long">
        <path className="cs-glow cs-beat" style={at(80, 74)} d="M80 81C70 74 71 66 76 66Q79 66 80 69Q81 66 84 66C89 66 90 74 80 81Z" />
      </Lotus>
      {[[34, 78], [126, 72], [110, 40]].map(([x, y], i) => (
        <path key={x} className="cs-petal cs-rise" style={at(x, y, -i * 1.2)} d={`M${x} ${y}q9 -9 0 -15q-9 6 0 15Z`} />
      ))}
    </>
  ),
  /* lifted from the ground by a clear question: the third eye alight, two rings of current */
  hyperx: () => (
    <>
      <ellipse className="cs-glow cs-ripple" cx="80" cy="117" rx="30" ry="4" opacity=".4" style={at(80, 117)} />
      <g className="cs-float">
        <g transform="translate(0 -6)">
          <Lotus arms="open" hair="short" />
          <path className="cs-star cs-beat" style={at(80, 38)} d="M80 31Q80 38 87 38Q80 38 80 45Q80 38 73 38Q80 38 80 31Z" />
        </g>
      </g>
      <Orbit cy={70} rx={66} ry={18} tilt={-14} />
      <Orbit cy={70} rx={66} ry={18} tilt={14} back />
      <path className="cs-glow cs-beat" style={at(42, 38)} d="M44 27L36 40H42L39 50L49 36H43L47 27Z" />
      <path className="cs-glow cs-beat" style={at(118, 38, -0.8)} d="M120 27L112 40H118L115 50L125 36H119L123 27Z" />
    </>
  ),
  /* a traveller at rest on a small world, other worlds passing */
  interplanetary: () => (
    <>
      <Sparks className="cs-beat" points={[[22, 28], [138, 22], [34, 84], [130, 88], [108, 12]]} />
      <circle className="cs-deep" cx="80" cy="134" r="37" />
      <path className="cs-line" d="M52 116q26 10 56 -2M62 124q20 5 38 -1" opacity=".5" />
      <g transform="translate(16 10) scale(.8)">
        <Lotus arms="open" />
      </g>
      <g className="cs-orbit" style={at(80, 66)}>
        <g transform="translate(22 66)">
          <circle className="cs-glow" r="7" />
          <ellipse className="cs-line" rx="13" ry="3.6" transform="rotate(-20)" />
        </g>
      </g>
    </>
  ),
  /* the storyteller: a book in the lap, its words leaving the page as light */
  book: () => (
    <>
      <Lotus arms="book" hair="long">
        <path className="cs-page" d="M80 88Q70 80 58 84V98Q70 94 80 101Q90 94 102 98V84Q90 80 80 88Z" />
        <path className="cs-page cs-leaf" style={at(80, 92)} d="M80 88Q90 80 102 84V98Q90 94 80 101Z" />
      </Lotus>
      <Sparks points={[[62, 74], [98, 72], [80, 76], [48, 62], [112, 60]]} />
    </>
  ),
  /* the keeper: candles, and the records turning around a still head */
  akashic: () => (
    <>
      <g className="cs-spin cs-slow" style={at(80, 46)}>
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <rect key={r} className="cs-page" x="75" y="3" width="10" height="13" rx="2" transform={`rotate(${r} 80 46)`} />
        ))}
      </g>
      <Lotus arms="knees" hair="long" />
      {[30, 130].map((x, i) => (
        <g key={x}>
          <rect className="cs-page" x={x - 4} y="90" width="8" height="17" rx="2" />
          <path className="cs-glow cs-flame" style={at(x, 88, -i * 0.5)} d={`M${x} 73Q${x + 7} 82 ${x} 88Q${x - 7} 82 ${x} 73Z`} />
        </g>
      ))}
    </>
  ),
  /* the dancer who paints the air */
  artx: () => (
    <>
      {["#ff9aa8", "#f5d08a", "#8fe3c0", "#c9a7ff"].map((c, i) => (
        <path key={c} className="cs-paint" pathLength={100} stroke={c} style={{ animationDelay: `${i * 0.18}s` }} d={`M${20 + i * 6} 96C${14 + i * 6} ${8 + i * 6} ${128 - i * 4} ${-6 + i * 7} ${138 - i * 5} 52`} />
      ))}
      <g className="cs-sway" style={at(78, 112)}>
        <path className="cs-leg" d="M78 80V111M82 80Q100 92 116 88" />
        <path className="cs-robe" d="M80 49C71 49 70 56 70 64L62 88Q80 95 100 86L90 64C90 56 89 49 80 49Z" />
        <path className="cs-arm" d="M73 55Q56 60 46 48M87 55Q106 54 120 44" />
        <path className="cs-face" d="M119 46L130 36" style={{ strokeWidth: 3 }} />
        <Head y={37} hair="bun" />
      </g>
    </>
  ),
  /* the tree pose inside its own thread of life */
  evolvemed: () => (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <g key={i} className="cs-helix" style={at(80, 0, -i * 0.21)}>
          <path className="cs-line cs-path" d={`M42 ${14 + i * 13}H118`} />
          <circle className="cs-glow" cx="42" cy={14 + i * 13} r="3.6" />
          <circle className="cs-petal" cx="118" cy={14 + i * 13} r="3.6" />
        </g>
      ))}
      <Tree hair="long" />
    </>
  ),
  /* tai chi: a small star held between the palms, its electrons around it */
  particlex: () => (
    <>
      <g className="cs-turn" style={at(80, 110)}>
        <path className="cs-leg" d="M75 80Q62 92 58 111M85 80Q98 92 102 111" />
        <path className="cs-robe" d="M80 49C71 49 69 56 69 64V88H91V64C91 56 89 49 80 49Z" />
        <Head y={37} hair="short" />
        <circle className="cs-glow cs-beat" cx="80" cy="73" r="11" style={at(80, 73)} />
        <path className="cs-arm" d="M72 55Q48 62 66 76M88 55Q112 62 94 76" />
      </g>
      {[0, 60, 120].map((r, i) => (
        <Orbit key={r} cy={73} rx={48} ry={15} tilt={r} back={i === 1} />
      ))}
    </>
  ),
};

export default function ChannelingScene({ scene, turn = 0 }: { scene: SceneKey; turn?: number }) {
  const Scene = SCENES[scene];
  return (
    <svg className="cs-scene" viewBox="0 0 160 122" aria-hidden="true" focusable="false" data-scene={scene}>
      <Scene turn={turn} />
    </svg>
  );
}
