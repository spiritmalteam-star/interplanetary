import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Gathering — Collective Intelligence & Creative Cooperation",
  description:
    "Gathering is ReflectMe's collective creative environment — meaningful connections, authentic crystal identities, collaborative exploration and shared intentions, held together by cooperation without domination.",
  path: "/gathering",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Shared halls",
    body: "Creations published from the fragments into shared halls — a book, a melody or a world finding its audience.",
  },
  {
    name: "Circles and rooms",
    body: "Circles and rooms shaped by intention — places where the gathering is about something, not just somewhere.",
  },
  {
    name: "Labs",
    body: "Laboratories where voice, listening and signal are explored together — experiments in how beings actually hear each other.",
  },
  {
    name: "Offering and resonance",
    body: "Work carried between crystals with its birthplace remembered — resonance as a response, not a metric to farm.",
  },
];

export default function GatheringPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Gathering"
      lede="Many crystals, one sky — cooperation without domination."
    >
      <JsonLd
        data={webPageLd({
          title: "Gathering — Collective Intelligence & Creative Cooperation",
          description:
            "A collective creative environment designed around meaningful connections, authentic crystal identities, collaborative exploration and shared intentions.",
          path: "/gathering",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Gathering", path: "/gathering" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A collective creative environment designed around meaningful
          connections, authentic crystal identities, collaborative exploration
          and shared intentions.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="ga-sky">
        <h2
          id="ga-sky"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Many crystals, one sky
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Gathering is the room where the fragments meet their public. What a
          visitor makes elsewhere in the Mirror — a book woven in Book Waver,
          a melody sketched in Aether Melody, an invention forged in Invent —
          can be carried into shared halls, where other crystals encounter
          it. Every participant is a crystal: an authentic presence with its
          own voice, not an avatar ranked against the others.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The design principle underneath is cooperation without domination.
          Circles and rooms are shaped by intention rather than by algorithms
          chasing attention; labs explore voice, listening and signal
          together; and when work resonates and travels between crystals, it
          carries its birthplace with it. The person who made something is
          never erased by the place it traveled to.
        </p>
      </section>

      <section aria-labelledby="ga-capabilities">
        <h2
          id="ga-capabilities"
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

      <section aria-labelledby="ga-cta" className="mt-12 text-center">
        <h2 id="ga-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Come as a voice, not as a ranking.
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
