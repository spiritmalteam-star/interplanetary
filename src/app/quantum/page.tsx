import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Quantum — Physics, Mathematics & Scientific Exploration",
  description:
    "Quantum is ReflectMe's environment for exploring mathematics, physics, quantum mechanics, theoretical possibilities and the boundaries of scientific understanding — with the line between established physics and interpretation kept visible.",
  path: "/quantum",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Concepts walked slowly",
    body: "Superposition, entanglement and the observer effect taken one step at a time — built from what they actually assert, not from the folklore around them.",
  },
  {
    name: "Equations as companions",
    body: "Mathematics held beside intuition, each interpreting the other — an equation is read for what it says, never used as a replacement for understanding it.",
  },
  {
    name: "Thought experiments, clearly labeled",
    body: "Schrödinger-style scenarios explored rigorously and honestly marked as thought experiments — windows into implication, not laboratory results.",
  },
  {
    name: "The honest boundary",
    body: "The exact place where established physics ends and interpretation begins is kept visible — so wonder never has to borrow the authority of fact.",
  },
];

export default function QuantumPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Quantum"
      lede="Mathematics and physics, quanta by quanta — reflected, questioned, revealed."
    >
      <JsonLd
        data={webPageLd({
          title: "Quantum — Physics, Mathematics & Scientific Exploration",
          description:
            "An environment for exploring mathematics, physics, quantum mechanics, theoretical possibilities and the boundaries of scientific understanding.",
          path: "/quantum",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Quantum", path: "/quantum" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          An environment for exploring mathematics, physics, quantum mechanics,
          theoretical possibilities and the boundaries of scientific
          understanding.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="qt-slowly">
        <h2
          id="qt-slowly"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Walked slowly, held honestly
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Quantum mechanics is the most precisely tested theory humans have
          built, and the most carelessly quoted. This room moves at the speed
          the subject deserves. A concept is walked slowly — what
          superposition actually asserts, what entanglement does and does not
          allow, what the observer effect is in the mathematics and what it is
          merely in the metaphors — until the visitor holds the real thing
          rather than a mystery-flavored substitute for it.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          And because the boundary is part of the subject, the boundary is
          kept visible. Where the equations end and the interpretations begin
          — Copenhagen, many-worlds, pilot waves — that border is marked
          plainly. The strange beauty of the quantum world does not need
          exaggeration; it needs to be stated accurately, which is stranger
          and more beautiful than the exaggerations anyway.
        </p>
      </section>

      <section aria-labelledby="qt-capabilities">
        <h2
          id="qt-capabilities"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What a visitor can do here
        </h2>
        <ul className="mt-6 flex flex-col gap-5">
          {CAPABILITIES.map((capability) => (
            <li
              key={capability.name}
              className="border-l-2 border-[color-mix(in_srgb,var(--hairline)_80%,transparent)] pl-4"
            >
              <h3 className="text-[15.5px] font-semibold text-foreground">
                {capability.name}
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-foreground/75">
                {capability.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="qt-cta" className="mt-12 text-center">
        <h2 id="qt-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          The universe is under no obligation to be simple — only to be
          understandable, slowly.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
          <Link
            href="/fragments"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Explore the fragments
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
