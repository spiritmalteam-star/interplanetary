import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "HealX — Well-Being & Reflective Exploration",
  description:
    "HealX is ReflectMe's supportive environment for self-reflection, general well-being and educational exploration — supportive and educational only, never a substitute for a physician, therapist or emergency care.",
  path: "/healx",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Reflective conversation",
    body: "Rest, stress and balance talked through honestly — a conversation about what a person is carrying and what they already know helps.",
  },
  {
    name: "Educational exploration",
    body: "How bodies and minds are understood — sleep, stress responses, habits — explored as knowledge, at whatever depth the curiosity asks.",
  },
  {
    name: "Mapping your own calm",
    body: "Mapping what a person already knows about their own calm — the practices, places and rhythms that have actually worked for them.",
  },
  {
    name: "Frontier science as knowledge",
    body: "New medical research explored as knowledge — clearly separated from personal guidance, with evidence, inference and open reflection kept apart.",
  },
];

export default function HealXPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="HealX"
      lede="Self-reflection and gentle well-being, held with the Mirror's care — never medical advice."
    >
      <JsonLd
        data={webPageLd({
          title: "HealX — Well-Being & Reflective Exploration",
          description:
            "A supportive environment for self-reflection, general well-being and educational exploration.",
          path: "/healx",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "HealX", path: "/healx" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A supportive environment for self-reflection, general well-being and
          educational exploration.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="hl-reflection">
        <h2
          id="hl-reflection"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Reflection, not prescription
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Well-being is mostly a conversation people are not having — about
          rest they are not taking, stress they are not naming, balance they
          have not examined in years. HealX is where that conversation can
          happen. It is reflective rather than prescriptive: it asks what a
          person already knows about their own calm, maps the practices and
          rhythms that have actually served them, and explores how bodies
          and minds are understood as knowledge — clearly, and at whatever
          depth the curiosity asks for.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Frontier medical science is welcome here too — as knowledge. New
          research is explored with its evidence, inference and open reflection
          kept visibly apart, and it is never translated into personal
          medical guidance. The line between learning and treatment is the
          foundation of this room, and it never moves.
        </p>
      </section>

      <section aria-labelledby="hl-capabilities">
        <h2
          id="hl-capabilities"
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

      <aside className="glass-soft mt-12 rounded-2xl border-l-2 border-[color-mix(in_srgb,var(--hairline)_80%,transparent)] px-5 py-5">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-foreground">
          The Mirror&apos;s care for your body
        </p>
        <p className="mt-2.5 text-[14px] leading-relaxed text-foreground/80">
          HealX is{" "}
          <strong className="font-semibold text-foreground">
            supportive and educational
          </strong>
          . It never promises medical cures, never diagnoses, and never
          guarantees psychological outcomes. It is not a substitute for a
          physician, therapist or emergency care — anyone in urgent need
          should seek a qualified professional or their local emergency
          services.
        </p>
      </aside>

      <section aria-labelledby="hl-cta" className="mt-12 text-center">
        <h2 id="hl-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Know your own calm a little better than yesterday.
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
