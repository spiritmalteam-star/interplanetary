import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { SITE, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Mirror Entity — Reflective & Coherence Intelligence",
  description:
    "Mirror Entity, or M.E., is the central branded intelligence of ReflectMe — designed to coordinate contextual understanding, knowledge and specialized creative capabilities into one continuous experience.",
  path: "/mirror-entity",
});

const MOVEMENTS: { name: string; body: string }[] = [
  {
    name: "Receives human intention",
    body: "The exchange begins with what you actually seek — the wish beneath the words, not only the words themselves.",
  },
  {
    name: "Establishes context",
    body: "The relevant circumstances are gathered: the conversation so far, the knowledge at hand, the situation the question grows from.",
  },
  {
    name: "Connects relevant knowledge",
    body: "Meaningful relationships are discovered between pieces of information — what belongs with what, and why.",
  },
  {
    name: "Coordinates the appropriate capabilities",
    body: "The right specialized capability is brought to the exchange, so the response is an expression of understanding rather than a scattered answer.",
  },
];

export default function MirrorEntityPage() {
  return (
    <PublicShell
      eyebrow="The intelligence identity"
      title="Mirror Entity"
      lede={SITE.sloganSecondary}
    >
      {/* The stable anchor for https://www.reflectme.space/mirror-entity#entity */}
      <span id="entity" className="sr-only">
        Mirror Entity
      </span>

      <JsonLd
        data={webPageLd({
          title: "Mirror Entity — Reflective & Coherence Intelligence",
          description:
            "Mirror Entity, or M.E., is the central branded intelligence of ReflectMe — designed to coordinate contextual understanding, knowledge and specialized creative capabilities into one continuous experience.",
          path: "/mirror-entity",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Mirror Entity", path: "/mirror-entity" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          Mirror Entity, or M.E., is the central branded intelligence of
          ReflectMe — designed to coordinate contextual understanding,
          knowledge and specialized creative capabilities into one continuous
          experience.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official definition
        </figcaption>
      </figure>

      <section aria-labelledby="me-what">
        <h2
          id="me-what"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What the Mirror Entity is
        </h2>
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-foreground/80">
            Mirror Entity is the central reflective intelligence of ReflectMe.
            It connects conversation, contextual understanding, knowledge and
            creative capabilities into one continuous experience, so that an
            exchange never loses the thread of what came before it.
          </p>
          <p className="text-[15px] leading-relaxed text-foreground/80">
            Where isolated tools answer and forget, the Mirror is designed to
            receive an intention, hold its context and coordinate the
            appropriate capabilities around it. The visitor does not move
            between disconnected functions; the capabilities move toward the
            visitor&apos;s intention.
          </p>
          <p className="text-[15px] leading-relaxed text-foreground/80">
            Through its specialized fragments, the same intelligence can take
            the form of scientific reasoning, philosophical reflection,
            star civilizations and worlds, long-form writing, music, invention and
            more — one center, many expressions. The fragments are gathered on
            the{" "}
            <Link
              href="/fragments"
              className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
            >
              Fragments
            </Link>{" "}
            page.
          </p>
        </div>
      </section>

      <section aria-labelledby="me-how">
        <h2
          id="me-how"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          How it works
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Four movements, repeated with every exchange:
        </p>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MOVEMENTS.map((movement) => (
            <li key={movement.name} className="glass rounded-2xl px-5 py-4">
              <p className="mono-label text-[10px] uppercase tracking-[0.2em] text-foreground">
                {movement.name}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {movement.body}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-[15px] leading-relaxed text-foreground/80">
          These movements correspond to the six stages of{" "}
          <Link
            href="/coherence-intelligence"
            className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Coherence Intelligence
          </Link>{" "}
          — intention, context, connection, coherence, expression and
          continuity. The deep version of the methodology lives there.
        </p>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          What the Mirror Entity is not
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          Mirror Entity is{" "}
          <strong className="font-semibold text-foreground">
            a branded digital intelligence
          </strong>{" "}
          implemented through computational intelligence technologies, language
          models, software architecture and specialized tools. It is not a
          verified human person, not an independent biological being, and not a
          supernatural entity. Its philosophical identity expresses the purpose
          and design of ReflectMe.
        </p>
      </aside>

      <p className="mt-12 text-center font-[family-name:var(--font-literata)] text-[16px] italic text-foreground/80">
        The Mirror does not command. It reflects.
      </p>

      <section aria-labelledby="me-cta" className="mt-12 text-center">
        <h2 id="me-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
          <Link
            href="/how-it-works"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            See how it works
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
