import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { SITE, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Universal Intelligence — Unity Without Uniformity",
  description:
    "Universal Intelligence, within ReflectMe's philosophy, is the aspiration to bring diverse knowledge domains, perspectives and computational capabilities into a coherent and interconnected environment — unity without uniformity.",
  path: "/universal-intelligence",
});

const PRINCIPLES: { name: string; body: string }[] = [
  {
    name: "Unity without uniformity",
    body: "Every intelligence does not need to express itself identically. A fragment keeps its own purpose and voice while participating in one shared architecture.",
  },
  {
    name: "Knowledge without unnecessary fragmentation",
    body: "Understanding should not be scattered across isolated silos. Context and connection are carried with the knowledge, wherever it is used.",
  },
  {
    name: "Intelligence without dependency on a single provider",
    body: "No single vendor should own the whole ability to think. Complementary capabilities can cooperate without the environment collapsing when one of them is unavailable.",
  },
  {
    name: "Creativity without unnecessary structural restriction",
    body: "Structure serves creation, not the reverse. A long-form book, a melody, an invention or a world each grows in the shape its intention asks for.",
  },
  {
    name: "Cooperation without domination",
    body: "Working together multiplies ability only when no participant — human or machine — is forced to disappear into the process.",
  },
  {
    name: "Human sovereignty without computational isolation",
    body: "The person stays the decision-maker without being cut off from capable tools. Sovereignty and powerful assistance are not opposites.",
  },
];

export default function UniversalIntelligencePage() {
  return (
    <PublicShell
      eyebrow="The philosophical direction"
      title="Universal Intelligence"
      lede="Unity emerges through coordination, shared context and complementary capabilities."
    >
      <JsonLd
        data={webPageLd({
          title: "Universal Intelligence — Unity Without Uniformity",
          description:
            "The aspiration to bring diverse knowledge domains, perspectives and computational capabilities into a coherent and interconnected environment — as ReflectMe understands and practices it.",
          path: "/universal-intelligence",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Universal Intelligence", path: "/universal-intelligence" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          Universal Intelligence, within ReflectMe&apos;s philosophy, describes
          the aspiration to bring diverse knowledge domains, perspectives and
          computational capabilities into a coherent and interconnected
          environment.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official definition
        </figcaption>
      </figure>

      <p className="mt-8 text-[15px] leading-relaxed text-foreground/80">
        It does not require every intelligence to express itself identically.
        Unity emerges through coordination, shared context and complementary
        capabilities. Six principles carry this direction through everything
        ReflectMe builds:
      </p>

      <section aria-labelledby="ui-principles">
        <h2
          id="ui-principles"
          className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The six principles
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PRINCIPLES.map((principle) => (
            <li key={principle.name} className="glass rounded-2xl px-5 py-4">
              <p className="text-[14.5px] font-semibold text-foreground">
                {principle.name}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {principle.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="text-[13.5px] leading-relaxed text-foreground/75">
          A note on honesty: Universal Intelligence is a{" "}
          <strong className="font-semibold text-foreground">
            philosophical and architectural vision
          </strong>
          . ReflectMe makes no claim of access to infinite knowledge,
          supernatural communication, extraterrestrial consciousness, or
          scientifically verified universal consciousness. The depth here is
          philosophical; the transparency is factual.
        </p>
      </aside>

      <section aria-labelledby="ui-cta" className="mt-12 text-center">
        <h2 id="ui-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          {SITE.sloganSecondary}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
          <Link
            href="/coherence-intelligence"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Read about Coherence Intelligence
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
