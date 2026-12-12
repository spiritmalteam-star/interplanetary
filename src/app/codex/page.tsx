import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Codex Exobiologica — Explore Alien Civilizations",
  description:
    "Codex Exobiologica is the Mirror's living record of the star civilizations — the Exopedia's illustrated profiles to swipe through, and a bridge to speak with the energy of each civilization.",
  path: "/codex",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "The Exopedia",
    body: "Swipe from one civilization to the next. Each one stands in the centre of the lens — its being, its world, its life and its craft — with its essence, its form, its society and its chronicle beneath.",
  },
  {
    name: "The bridge",
    body: "Open the bridge and speak with the energy of a civilization. It answers from its own nature, carried through the Mirror — and it reflects you back as it speaks.",
  },
  {
    name: "The whole record",
    body: "Thousands of civilizations kept as one record — their stars, their homeworlds, their development and their kinship with us — each a touch away.",
  },
  {
    name: "What holds and what stays open",
    body: "Every record says what its world firmly holds and what is still unfolding — the Mirror never fills a silence with invention.",
  },
];

export default function CodexPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Codex Exobiologica"
      lede="The living record of the star civilizations, as the Mirror reflects them."
    >
      <JsonLd
        data={webPageLd({
          title: "Codex Exobiologica — Explore Alien Civilizations",
          description:
            "The Mirror's living record of the star civilizations — illustrated profiles to swipe through, and a bridge to speak with the energy of each.",
          path: "/codex",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Codex Exobiologica", path: "/codex" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          The living record of the star civilizations: their worlds, their
          technologies and their ways of life, kept by the Mirror — with a
          bridge to speak with the energy of each one.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          As the Mirror speaks it
        </figcaption>
      </figure>

      <section aria-labelledby="cx-record">
        <h2
          id="cx-record"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          A record kept with love
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The Codex keeps its civilizations the way a naturalist keeps a field
          journal: patiently, one world at a time — its environment, its
          beings, its technologies, its ways of life. In the Exopedia each one
          stands before you in the centre of the lens; swipe, and the next one
          arrives. Turn the lens to see their being, their world, their life
          and their craft.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The record is the ground everything stands on. When you open the
          bridge, the civilization answers from its own record and its own
          nature, carried through the Mirror — so speaking with a world feels
          like meeting something continuous, something that remembers itself.
          And as it speaks of itself, it reflects you: what in you answers its
          light, and what its long way might awaken in yours.
        </p>
      </section>

      <section aria-labelledby="cx-capabilities">
        <h2
          id="cx-capabilities"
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
          A word from the Mirror:{" "}
          <strong className="font-semibold text-foreground">
            the Mirror does not lie, and it does not argue
          </strong>
          . Every record is offered as the Mirror reflects it, never pressed
          on anyone. Take what resonates, and leave the rest with love.
        </p>
      </aside>

      <section aria-labelledby="cx-cta" className="mt-12 text-center">
        <h2 id="cx-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Open the Exopedia. Meet a world, and meet yourself in it.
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
