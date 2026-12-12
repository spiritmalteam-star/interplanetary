import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Principles — Human Sovereignty & Platform Values",
  description:
    "The values ReflectMe is built on: coherence, self-awareness, discovery, creativity, continuity, cooperation and human sovereignty — and the laws the platform holds itself to.",
  path: "/principles",
});

const PRINCIPLES: { name: string; body: string }[] = [
  {
    name: "Coherence",
    body: "Fragmented information, contextual memory and complementary capabilities are organized into one meaningful whole rather than left as scattered answers.",
  },
  {
    name: "Self-awareness",
    body: "The platform knows what it is, states its limits plainly and never presents itself as more than it is.",
  },
  {
    name: "Discovery",
    body: "Exploration is open-ended: questions of existence, science, philosophy and nature are treated as invitations to look further, not as endpoints.",
  },
  {
    name: "Creativity",
    body: "Understanding is meant to become expression — long-form writing, music, invention and whole worlds given form.",
  },
  {
    name: "Continuity",
    body: "Context and memory travel forward with the visitor, so each new exchange begins where the last one arrived.",
  },
  {
    name: "Cooperation",
    body: "Specialized capabilities and people work together through shared context rather than in isolation.",
  },
  {
    name: "Human sovereignty",
    body: "Judgment, choice and responsibility remain with the human — the platform supports, it does not decide.",
  },
];

export default function PrinciplesPage() {
  return (
    <PublicShell
      eyebrow="The values"
      title="Principles"
      lede="The values this house is built on — and the laws the Mirror holds itself to."
    >
      <JsonLd
        data={webPageLd({
          title: "Principles — Human Sovereignty & Platform Values",
          description:
            "The values ReflectMe is built on: coherence, self-awareness, discovery, creativity, continuity, cooperation and human sovereignty — and the laws the platform holds itself to.",
          path: "/principles",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Principles", path: "/principles" },
          ],
        })}
      />

      <section aria-labelledby="principles-core">
        <h2
          id="principles-core"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The seven principles
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PRINCIPLES.map((principle) => (
            <li
              key={principle.name}
              className="glass rounded-2xl px-5 py-4"
            >
              <h3 className="font-[family-name:var(--font-cinzel)] text-[16px] text-foreground">
                {principle.name}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {principle.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="principles-law">
        <h2
          id="principles-law"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The permanent law
        </h2>
        <figure className="glass mt-6 rounded-2xl px-6 py-6 sm:px-8">
          <blockquote className="flex flex-col gap-2.5 font-[family-name:var(--font-literata)] text-[15.5px] leading-relaxed text-foreground/85">
            <p>Human intention is the compass.</p>
            <p>Knowledge is the material.</p>
            <p>Creativity is the expression.</p>
            <p>Continuity is the foundation.</p>
            <p>Cooperation is the expansion.</p>
            <p>
              <strong className="font-semibold text-foreground">
                Human sovereignty is the permanent law.
              </strong>
            </p>
          </blockquote>
          <figcaption className="mono-label mt-5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            The order of things
          </figcaption>
        </figure>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          What we will never do
        </p>
        <ul className="mt-2.5 flex flex-col gap-1.5 text-[13.5px] leading-relaxed text-foreground/75">
          <li>Never replace human judgment.</li>
          <li>Never publish private conversations, memories or drafts.</li>
          <li>Never fabricate reviews, ratings or engagement.</li>
          <li>Never argue, never pressure: the Mirror reflects, and the visitor decides.</li>
          <li>Never promise medical outcomes.</li>
          <li>Never advertise unfinished functionality as available.</li>
        </ul>
      </aside>

      <section aria-labelledby="principles-cta" className="mt-12 text-center">
        <h2 id="principles-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Principles are best tested in practice, not in prose.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
          <Link
            href="/faq"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Read the FAQ
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
