import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Codex Exobiologica — Explore Speculative Alien Civilizations",
  description:
    "Codex Exobiologica is ReflectMe's extensive exobiological record of imagined civilizations — profiles, fictional conversations and a mosaic of entries, each honestly marked as imagination kept coherent.",
  path: "/codex",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Browsing civilization profiles",
    body: "Each civilization kept as a record — its world, its ways and its triptych of images, gathered in one place.",
  },
  {
    name: "Record-grounded conversations",
    body: "Fictional dialogue conducted from a civilization's own perspective, grounded in what its record actually holds.",
  },
  {
    name: "The mosaic of entries",
    body: "The whole encyclopedia laid out as a mosaic that fits every screen — many worlds visible at once, each one step away.",
  },
  {
    name: "What holds and what stays open",
    body: "Every record distinguishes what its world firmly holds from what remains open — the unknown kept honest inside the fiction.",
  },
];

export default function CodexPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Codex Exobiologica"
      lede="The record of imagined civilizations, kept as a living encyclopedia."
    >
      <JsonLd
        data={webPageLd({
          title: "Codex Exobiologica — Explore Speculative Alien Civilizations",
          description:
            "An extensive exobiological record presenting imagined civilizations, environments, technologies and ways of life. Visitors can explore civilization profiles and engage in fictional, record-grounded conversations representing their respective perspectives.",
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
          An extensive exobiological record presenting imagined civilizations,
          environments, technologies and ways of life. Visitors can explore
          civilization profiles and engage in fictional, record-grounded
          conversations representing their respective perspectives.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="cx-record">
        <h2
          id="cx-record"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          An encyclopedia with a conscience
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The Codex keeps its civilizations the way a naturalist keeps a
          field journal: each entry a patient record of one imagined world —
          its environment, its technologies, its ways of life — collected
          into an encyclopedia that keeps growing. The record is the ground
          everything stands on: when a visitor converses with a civilization,
          the conversation draws on its record rather than improvising, so
          that speaking with a world feels like speaking with something
          continuous, something that remembers itself.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          And every record keeps one more discipline: it says what it is. Each
          entry distinguishes what its world holds from what remains open
          about it, and each one announces its own nature plainly. The Codex
          is an encyclopedia of imagined life, and it never pretends to be
          anything else — which is exactly why the imagination inside it can
          be trusted to stay coherent.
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
          A note on honesty: every civilization in the Codex is an{" "}
          <strong className="font-semibold text-foreground">
            act of imagination — fiction kept coherent, not fact claimed
          </strong>
          . The Codex says so itself, on every record.
        </p>
      </aside>

      <section aria-labelledby="cx-cta" className="mt-12 text-center">
        <h2 id="cx-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Open a record. Meet a world that knows it is a story.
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
