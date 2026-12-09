import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Interplanetary — Speculative Civilizations & Worlds",
  description:
    "Interplanetary is ReflectMe's speculative worldbuilding environment — imagined civilizations, environments, technologies and ways of life, presented as fiction kept coherent, never as fact claimed.",
  path: "/interplanetary",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Profiles of imagined civilizations",
    body: "Civilizations met the way a traveler meets a city — through their histories, their values and the questions they learned to ask.",
  },
  {
    name: "Coherent systems, not costumes",
    body: "Technologies, ecologies and social forms considered together as one system — each part asked what it costs, what it enables and what it presumes.",
  },
  {
    name: "Internal consistency testing",
    body: "A world tested against itself: does its biology feed its economy, does its physics permit its architecture, do its values survive its history?",
  },
  {
    name: "Conversation inside a world's voice",
    body: "When asked, the conversation stays inside a civilization's own voice — answering as that world would answer, within what that world knows.",
  },
];

export default function InterplanetaryPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Interplanetary"
      lede="Imagined civilizations, environments and ways of life."
    >
      <JsonLd
        data={webPageLd({
          title: "Interplanetary — Speculative Civilizations & Worlds",
          description:
            "A speculative worldbuilding environment presenting imagined civilizations, environments, technologies and ways of life.",
          path: "/interplanetary",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Interplanetary", path: "/interplanetary" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A speculative worldbuilding environment presenting imagined
          civilizations, environments, technologies and ways of life.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="ip-worlds">
        <h2
          id="ip-worlds"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Worlds built to hold together
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          A civilization is only interesting if it could hang together — if
          its energy feeds its cities, its cities fit its planet, its planet
          shapes its rituals, and its rituals make sense to the beings who
          keep them. Interplanetary builds in that spirit. Each imagined
          civilization is treated as a coherent system: technologies,
          ecologies and social forms considered together, tested against each
          other, adjusted until the whole holds.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          That discipline is what separates worldbuilding from decoration. A
          glowing skyline is easy; a skyline that follows from the gravity,
          the atmosphere and the history beneath it is craft. The
          conversation honors that craft — it can stay inside a world&apos;s
          own voice when asked, and it keeps each world&apos;s rules when the
          visitor pushes against them.
        </p>
      </section>

      <section aria-labelledby="ip-capabilities">
        <h2
          id="ip-capabilities"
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

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="text-[13.5px] leading-relaxed text-foreground/75">
          A note on honesty: this is{" "}
          <strong className="font-semibold text-foreground">
            speculative fiction — worldbuilding, not testimony
          </strong>
          . No claim is made of real contact with, or knowledge of,
          extraterrestrial civilizations.
        </p>
      </aside>

      <section aria-labelledby="ip-cta" className="mt-12 text-center">
        <h2 id="ip-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Every world here is a thought experiment about how to live.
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
