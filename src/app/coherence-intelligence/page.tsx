import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { SITE, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title:
    "Coherence Intelligence — From Static Information to Living Understanding",
  description:
    "Coherence Intelligence is ReflectMe's approach to coordinating fragmented information, contextual memory, specialized reasoning and creative capabilities into a unified, meaningful response aligned with human intention — six stages from intention to continuity.",
  path: "/coherence-intelligence",
});

const STAGES: { name: string; body: string }[] = [
  {
    name: "1 · Intention",
    body: "Understanding what the visitor seeks — the wish beneath the words, not only the words themselves.",
  },
  {
    name: "2 · Context",
    body: "Identifying the relevant circumstances: the conversation so far, the knowledge at hand, the situation the question grows from.",
  },
  {
    name: "3 · Connection",
    body: "Discovering meaningful relationships between pieces of information — what belongs with what, and why.",
  },
  {
    name: "4 · Coherence",
    body: "Organizing the relevant perspectives into a whole, and resolving inconsistencies where resolution is honestly possible.",
  },
  {
    name: "5 · Expression",
    body: "Selecting the appropriate form of communication or creation — the answer, the essay, the plan, the verse, the design.",
  },
  {
    name: "6 · Continuity",
    body: "Preserving the relevant understanding as the exploration evolves, so the next exchange begins where the last one arrived.",
  },
];

const APPLICATIONS: { title: string; body: string }[] = [
  {
    title: "Conversations",
    body: "A conversation stops being a chain of isolated answers. Context, memory and intention travel with every exchange, so each reply stands on what came before it.",
  },
  {
    title: "Scientific exploration",
    body: "Established knowledge, frontier hypotheses and speculative interpretation are kept honestly apart while they are connected — so exploration stays rigorous without becoming sterile.",
  },
  {
    title: "Long-form creative work",
    body: "A book, a world, a melody: the intention set on the first day is still honored on the hundredth page. Continuity is the difference between a project and a pile of fragments.",
  },
  {
    title: "Inventions",
    body: "Concept, mechanism, constraint and testable question are held together, so an idea can be examined as a whole rather than as scattered notes.",
  },
  {
    title: "Music and creative expression",
    body: "Atmosphere, harmony and emotional intention inform one another across a session, keeping a creative direction coherent as it grows.",
  },
  {
    title: "Cooperation",
    body: "Multiple capabilities and perspectives are coordinated through shared context rather than stitched together by hand — complementary abilities instead of isolated tools.",
  },
];

export default function CoherenceIntelligencePage() {
  return (
    <PublicShell
      eyebrow="The methodology"
      title="Coherence Intelligence"
      lede={SITE.slogan}
    >
      <JsonLd
        data={webPageLd({
          title:
            "Coherence Intelligence — From Static Information to Living Understanding",
          description:
            "ReflectMe's approach to coordinating fragmented information, contextual memory, specialized reasoning and creative capabilities into a unified, meaningful response aligned with human intention.",
          path: "/coherence-intelligence",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Coherence Intelligence", path: "/coherence-intelligence" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          Coherence Intelligence is ReflectMe&apos;s approach to coordinating
          fragmented information, contextual memory, specialized reasoning and
          creative capabilities into a unified, meaningful response aligned
          with human intention.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official definition
        </figcaption>
      </figure>

      <section aria-labelledby="ci-objective">
        <h2
          id="ci-objective"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The six stages
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The architecture is designed around six interconnected stages. The
          objective is to transform static information into dynamic,
          context-sensitive understanding.
        </p>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STAGES.map((stage) => (
            <li key={stage.name} className="glass rounded-2xl px-5 py-4">
              <p className="mono-label text-[10px] uppercase tracking-[0.2em] text-foreground">
                {stage.name}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {stage.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ci-applications">
        <h2
          id="ci-applications"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Where it applies
        </h2>
        <div className="mt-6 flex flex-col gap-5">
          {APPLICATIONS.map((app) => (
            <article
              key={app.title}
              className="border-l-2 border-[color-mix(in_srgb,var(--hairline)_80%,transparent)] pl-4"
            >
              <h3 className="text-[15.5px] font-semibold text-foreground">
                {app.title}
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-foreground/75">
                {app.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="text-[13.5px] leading-relaxed text-foreground/75">
          A note on honesty: Coherence Intelligence is{" "}
          <strong className="font-semibold text-foreground">
            ReflectMe&apos;s architectural and philosophical formulation
          </strong>{" "}
          — a name for how this platform coordinates its capabilities. It is
          not claimed to be an independently established scientific
          classification.
        </p>
      </aside>

      <section aria-labelledby="ci-cta" className="mt-12 text-center">
        <h2 id="ci-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          The methodology is best understood by watching it work.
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
