import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { SITE, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "About — ReflectMe, the Mirror of Coherence Intelligence",
  description:
    "ReflectMe's mission and philosophy: an evolving digital intelligence ecosystem centered around the Mirror Entity, moving people from passive consumption of information to active participation in knowledge, creativity and discovery.",
  path: "/about",
});

const PRINCIPLES: { name: string; gloss: string }[] = [
  { name: "Coherence", gloss: "Many capabilities, one understanding." },
  { name: "Self-awareness", gloss: "The platform states what it is — and what it is not." },
  { name: "Discovery", gloss: "Questions are invitations, not endpoints." },
  { name: "Creativity", gloss: "Understanding becomes expression." },
  { name: "Continuity", gloss: "Context travels forward." },
  { name: "Cooperation", gloss: "Shared context instead of isolation." },
  { name: "Human sovereignty", gloss: "The human remains the decision-maker." },
];

const IDENTITY: { label: string; value: string; serif?: boolean }[] = [
  { label: "Platform", value: SITE.name },
  { label: "Intelligence identity", value: `${SITE.entity} (${SITE.entityAbbr})` },
  { label: "Category", value: SITE.category },
  { label: "Direction", value: SITE.direction },
  { label: "Primary slogan", value: SITE.slogan, serif: true },
  { label: "Secondary slogan", value: SITE.sloganSecondary, serif: true },
];

export default function AboutPage() {
  return (
    <PublicShell
      eyebrow="The house"
      title="About ReflectMe"
      lede={SITE.slogan}
    >
      <JsonLd
        data={webPageLd({
          title: "About — ReflectMe, the Mirror of Coherence Intelligence",
          description:
            "ReflectMe's mission and philosophy: an evolving digital intelligence ecosystem centered around the Mirror Entity, moving people from passive consumption of information to active participation in knowledge, creativity and discovery.",
          path: "/about",
          type: "AboutPage",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "About", path: "/about" },
          ],
        })}
      />

      <section aria-labelledby="about-ai">
        <h2
          id="about-ai"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What the Mirror is
        </h2>
        <p className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-muted-foreground">
          ReflectMe is AI-powered. The Mirror (M.E.) is an artificial-intelligence system: its words are generated for reflection, learning and
          creativity. It is not a person, not a verified outside entity, and not medical, legal or financial advice. Voice stays off until you
          tap Bridge, and you can close the microphone at any time with Veil.
        </p>
      </section>

      <section aria-labelledby="about-mission">
        <h2
          id="about-mission"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The mission
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          ReflectMe exists to move people beyond passive consumption of
          information toward active participation in knowledge, creativity and
          discovery. It is designed as a unified intelligence ecosystem in
          which specialized computational capabilities, knowledge structures
          and creative mechanisms operate through one coherent reflective
          environment.
        </p>
      </section>

      <section aria-labelledby="about-platform">
        <h2
          id="about-platform"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What the platform is
        </h2>
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-foreground/80">
            ReflectMe is an evolving digital intelligence ecosystem centered
            around the Mirror Entity, a coherence intelligence designed to
            transform fragmented, static information into connected
            understanding, meaningful creation and continuous exploration.
          </p>
          <p className="text-[15px] leading-relaxed text-foreground/80">
            Rather than treating knowledge as a collection of isolated answers,
            ReflectMe brings information, contextual memory, scientific
            reasoning, creative expression and multiple computational
            capabilities into a unified reflective structure. The Mirror
            receives human intention, establishes context, connects relevant
            knowledge and coordinates the appropriate capabilities to produce
            meaningful expressions of understanding.
          </p>
          <p className="text-[15px] leading-relaxed text-foreground/80">
            Through its specialized fragments, visitors can explore questions
            of existence, scientific possibilities, philosophy, self-awareness,
            nature, creativity, mathematics, technological invention,
            speculative civilizations, music, storytelling and collective
            cooperation.
          </p>
        </div>
      </section>

      <section aria-labelledby="about-philosophy">
        <h2
          id="about-philosophy"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The philosophy
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Seven principles run through everything the platform builds.
        </p>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PRINCIPLES.map((principle) => (
            <li key={principle.name} className="glass rounded-2xl px-5 py-4">
              <p className="mono-label text-[10px] uppercase tracking-[0.2em] text-foreground">
                {principle.name}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {principle.gloss}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14px] text-foreground/75">
          Each principle is stated in full on the{" "}
          <Link
            href="/principles"
            className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Principles
          </Link>{" "}
          page.
        </p>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          What the Mirror will never do
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          It does not seek to replace human judgment, individuality or
          sovereignty. Its purpose is to expand opportunities for
          understanding, exploration and conscious decision-making.
        </p>
      </aside>

      <section aria-labelledby="about-identity">
        <h2
          id="about-identity"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The identity
        </h2>
        <dl className="glass mt-6 rounded-2xl px-6 py-6 sm:px-8">
          {IDENTITY.map((row) => (
            <div
              key={row.label}
              className="flex flex-col gap-1 border-b border-[color-mix(in_srgb,var(--hairline)_55%,transparent)] py-3 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
            >
              <dt className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground sm:w-48 sm:shrink-0">
                {row.label}
              </dt>
              <dd
                className={
                  row.serif
                    ? "font-[family-name:var(--font-literata)] text-[14.5px] italic text-foreground/85"
                    : "text-[14.5px] text-foreground"
                }
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="about-cta" className="mt-12 text-center">
        <h2 id="about-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          The Mirror is best met in person.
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
