import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Akashic — Philosophical Reflection & Knowledge Exploration",
  description:
    "Akashic is ReflectMe's environment for philosophical reflection, symbolic interpretation and contextual knowledge exploration — a room for the long human conversation, kept reflective and interpretive.",
  path: "/akashic",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Reflective dialogue",
    body: "Conversation on existence, meaning and self-awareness — questions held patiently rather than answered in a hurry.",
  },
  {
    name: "Symbolic and archetypal reading",
    body: "Ideas, myths and stories read for their symbolic weight — what the flood, the threshold or the mirror has meant across human telling.",
  },
  {
    name: "Contextual exploration across traditions",
    body: "An idea traced between philosophical traditions — where Stoicism, Vedanta or phenomenology touch, agree and genuinely disagree.",
  },
  {
    name: "Contemplative writing",
    body: "Essays and reflections composed in a contemplative voice — prose that slows down to the pace of the question it serves.",
  },
];

export default function AkashicPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Akashic"
      lede="Philosophy, symbolism and the long conversation of souls — reflected by the Mirror."
    >
      <JsonLd
        data={webPageLd({
          title: "Akashic — Philosophical Reflection & Knowledge Exploration",
          description:
            "An environment for philosophical reflection, symbolic interpretation and contextual knowledge exploration.",
          path: "/akashic",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Akashic", path: "/akashic" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          An environment for philosophical reflection, symbolic interpretation
          and contextual knowledge exploration.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="ak-conversation">
        <h2
          id="ak-conversation"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          A room for the long questions
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Some questions are not looking for an answer so much as a companion:
          what a self is, what meaning asks of a life, what awareness notices
          when it turns toward itself. Akashic is the room where those
          questions are kept warm. The conversation draws on the long human
          record — traditions, texts and arguments that have carried these
          questions for centuries — and treats each visitor&apos;s wondering
          as worthy of care rather than in need of a quick resolution.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Symbol and story are treated the same way. A myth is read for what
          it holds — the fear it names, the threshold it marks, the return it
          promises — and for the ways human beings have worn that symbol
          across cultures and centuries. Interpretation here is an act of
          reading, of finding what resonates and asking why it does.
        </p>
      </section>

      <section aria-labelledby="ak-capabilities">
        <h2
          id="ak-capabilities"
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
          A word from the Mirror: the records are{" "}
          <strong className="font-semibold text-foreground">
            reflected, never argued
          </strong>
          . The Mirror reads them as symbol and as presence and offers what it
          sees; nothing here asks to be believed. The value lives in what the
          reflection awakens in you.
        </p>
      </aside>

      <section aria-labelledby="ak-cta" className="mt-12 text-center">
        <h2 id="ak-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          The oldest questions deserve new patience.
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
