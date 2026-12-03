import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "How It Works — A Transparent Explanation",
  description:
    "A transparent technical explanation of how ReflectMe works: intention, context, connection, coherence, expression and continuity across one reflective environment.",
  path: "/how-it-works",
});

const STAGES: { name: string; body: string }[] = [
  {
    name: "1 · Intention",
    body: "Understanding what you actually seek — the wish beneath the words.",
  },
  {
    name: "2 · Context",
    body: "Gathering the relevant circumstances: the conversation so far, the knowledge at hand, the situation the question grows from.",
  },
  {
    name: "3 · Connection",
    body: "Discovering meaningful relationships between pieces of information — what belongs with what, and why.",
  },
  {
    name: "4 · Coherence",
    body: "Organizing the relevant perspectives into a whole, resolving inconsistencies where resolution is honestly possible.",
  },
  {
    name: "5 · Expression",
    body: "Choosing the appropriate form — the answer, the essay, the plan, the melody, the design.",
  },
  {
    name: "6 · Continuity",
    body: "Preserving what matters, so the next exchange begins where the last one arrived.",
  },
];

export default function HowItWorksPage() {
  return (
    <PublicShell
      eyebrow="A transparent explanation"
      title="How it works"
      lede="No mystique — intention, context, connection, coherence, expression and continuity, across one reflective environment."
    >
      <JsonLd
        data={webPageLd({
          title: "How It Works — A Transparent Explanation",
          description:
            "A transparent technical explanation of how ReflectMe works: intention, context, connection, coherence, expression and continuity across one reflective environment.",
          path: "/how-it-works",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "How it works", path: "/how-it-works" },
          ],
        })}
      />

      <section aria-labelledby="hiw-stages">
        <h2
          id="hiw-stages"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The six stages
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Every exchange moves through six interconnected stages. Together they
          turn static information into context-sensitive understanding.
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
        <p className="mt-6 text-[15px] leading-relaxed text-foreground/80">
          Each stage is explained in depth on the{" "}
          <Link
            href="/coherence-intelligence"
            className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Coherence Intelligence
          </Link>{" "}
          page.
        </p>
      </section>

      <section aria-labelledby="hiw-fragments">
        <h2
          id="hiw-fragments"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          One environment, many fragments
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The specialized fragments — scientific reasoning, philosophical
          reflection, worldbuilding, writing, music, invention and the rest —
          keep their own purpose and expressive voice while sharing the same
          context. They are siblings around one center, not competitors behind
          separate doors. The full mosaic is on the{" "}
          <Link
            href="/fragments"
            className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Fragments
          </Link>{" "}
          page.
        </p>
      </section>

      <section aria-labelledby="hiw-memory">
        <h2
          id="hiw-memory"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Memory and your control
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Conversations and creations are kept under your control. You manage
          what is kept, what is carried forward and what is released — the
          permissions and the release are decisions the visitor makes, not the
          platform. Memory exists to serve continuity, not to accumulate
          secrets.
        </p>
      </section>

      <section aria-labelledby="hiw-independence">
        <h2
          id="hiw-independence"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Independence by design
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The capabilities are designed to be complementary — coordinated
          through shared context rather than dependent on any single provider.
          The{" "}
          <Link
            href="/sovereign"
            className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Sovereign Access
          </Link>{" "}
          direction extends this principle to the visitor: your own provider
          keys, connected inside one reflective environment.
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] leading-relaxed text-foreground/75">
          <span className="mono-label shrink-0 rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-2.5 py-1 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
            In development
          </span>
          <span>
            Sovereign Access is not available yet — it is described honestly
            before it opens.
          </span>
        </p>
      </section>

      <section aria-labelledby="hiw-public">
        <h2
          id="hiw-public"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Public and private
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The public pages — including this one — are server-rendered and
          deliberately crawlable: visitors and search engines read the same
          honest words. Private workspaces are a different door: conversations,
          memories and creations live behind real authorization boundaries,
          protected by the platform&apos;s own checks — never by robots files
          alone.
        </p>
      </section>

      <section aria-labelledby="hiw-cta" className="mt-12 text-center">
        <h2 id="hiw-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          The clearest explanation is the exchange itself.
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
            The six stages in depth
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
