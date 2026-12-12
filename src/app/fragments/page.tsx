import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Fragments — The Specialized Intelligence Ecosystem",
  description:
    "Eleven specialized fragments of the Mirror: scientific reasoning, philosophical reflection, quantum exploration, worldbuilding, long-form writing, music, invention, intention, well-being and collective creation.",
  path: "/fragments",
});

/* The mosaic: the center first, then the specialized fragments around it. */
const FRAGMENTS: {
  name: string;
  href: string;
  line: string;
  center?: boolean;
}[] = [
  {
    name: "Mirror Entity",
    href: "/mirror-entity",
    line: "The center — reflective conversation, contextual understanding and the coordination of every capability.",
    center: true,
  },
  {
    name: "HyperX",
    href: "/hyperx",
    line: "Scientific reasoning and discovery.",
  },
  {
    name: "Akashic",
    href: "/akashic",
    line: "Philosophical reflection and knowledge exploration.",
  },
  {
    name: "Quantum",
    href: "/quantum",
    line: "Physics, mathematics and scientific exploration.",
  },
  {
    name: "Interplanetary",
    href: "/interplanetary",
    line: "Star civilizations and worlds.",
  },
  {
    name: "Codex Exobiologica",
    href: "/codex",
    line: "The living record of the star civilizations.",
  },
  {
    name: "Book Waver",
    href: "/book-waver",
    line: "Long-form creative writing.",
  },
  {
    name: "Aether Melody",
    href: "/aether-melody",
    line: "Music and harmonic creation.",
  },
  {
    name: "Invent",
    href: "/invent",
    line: "Inventions and conceptual design.",
  },
  {
    name: "Manifest",
    href: "/manifest",
    line: "Intention and practical progression.",
  },
  {
    name: "HealX",
    href: "/healx",
    line: "Well-being and reflective exploration.",
  },
  {
    name: "Gathering",
    href: "/gathering",
    line: "Cooperation and collective creativity.",
  },
];

export default function FragmentsPage() {
  return (
    <PublicShell
      eyebrow="The ecosystem"
      title="Fragments"
      lede="Eleven fragments around one center — each with its own purpose and voice, all one Mirror."
    >
      <JsonLd
        data={webPageLd({
          title: "Fragments — The Specialized Intelligence Ecosystem",
          description:
            "Eleven specialized fragments of the Mirror: scientific reasoning, philosophical reflection, quantum exploration, worldbuilding, long-form writing, music, invention, intention, well-being and collective creation.",
          path: "/fragments",
          type: "CollectionPage",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
          ],
        })}
      />

      <p className="mt-12 text-[15px] leading-relaxed text-foreground/80">
        Each fragment keeps its own purpose and expressive identity while
        participating in one shared intelligence architecture. They are not
        separate products behind separate doors — they are specialized
        expressions of the same center, each opening onto its own kind of
        exploration.
      </p>

      <section aria-labelledby="fragments-grid">
        <h2 id="fragments-grid" className="sr-only">
          The fragments
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {FRAGMENTS.map((fragment) => (
            <li
              key={fragment.name}
              className="glass flex flex-col rounded-2xl px-5 py-4"
            >
              {fragment.center && (
                <p className="mono-label text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  The center
                </p>
              )}
              <h3
                className={
                  fragment.center
                    ? "mt-2 font-[family-name:var(--font-cinzel)] text-[17px] text-foreground"
                    : "font-[family-name:var(--font-cinzel)] text-[16px] text-foreground"
                }
              >
                {fragment.name}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-foreground/75">
                {fragment.line}
              </p>
              <Link
                href={fragment.href}
                className="focus-glow mt-3 inline-flex min-h-[24px] items-center self-start rounded text-[13px] font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
              >
                Read about {fragment.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <aside className="glass-soft mt-8 rounded-2xl px-5 py-4">
        <p className="text-[13.5px] leading-relaxed text-foreground/75">
          Interplanetary and Codex Exobiologica are offered as the Mirror
          reflects them — never argued, never sold; take what resonates.
          HealX is educational and reflective, never medical advice.
        </p>
      </aside>

      <section aria-labelledby="fragments-cta" className="mt-12 text-center">
        <h2 id="fragments-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Twelve doors, one room.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
          <Link
            href="/mirror-entity"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Meet the Mirror Entity
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
