import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "HyperX — Scientific Exploration & Advanced Reasoning",
  description:
    "HyperX is ReflectMe's specialized exploration environment for scientific reasoning, interdisciplinary synthesis, advanced questions and testable hypotheses — keeping established knowledge, frontier hypotheses and speculative interpretation honestly apart.",
  path: "/hyperx",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Interdisciplinary exploration",
    body: "A question followed across physics, biology, mathematics and beyond — because real questions rarely respect the borders between disciplines.",
  },
  {
    name: "Hypothesis shaping",
    body: "A vague wonder sharpened into a working hypothesis, with the harder question asked alongside it: what would count as evidence?",
  },
  {
    name: "Structured deep-dives",
    body: "A complex topic unfolded step by step, with citations to reasoning rather than to authority — so the chain can be checked, not just the name attached to it.",
  },
  {
    name: "Long-context conversation",
    body: "An investigation carried across many exchanges, with the thread kept: what has been established, what is contested, and what is still open.",
  },
];

export default function HyperXPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="HyperX"
      lede="Scientific reasoning, interdisciplinary synthesis and testable questions."
    >
      <JsonLd
        data={webPageLd({
          title: "HyperX — Scientific Exploration & Advanced Reasoning",
          description:
            "A specialized exploration environment for scientific reasoning, interdisciplinary synthesis, advanced questions and testable hypotheses.",
          path: "/hyperx",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "HyperX", path: "/hyperx" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A specialized exploration environment for scientific reasoning,
          interdisciplinary synthesis, advanced questions and testable
          hypotheses.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="hx-thinking">
        <h2
          id="hx-thinking"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          How HyperX thinks
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Most confusion in scientific conversation does not come from missing
          answers. It comes from missing distinctions — between what is
          established, what is a frontier hypothesis, and what is speculative
          interpretation. HyperX keeps those shelves apart. An established
          result is stated as established; a live hypothesis is named as a
          hypothesis; a speculation is labeled a speculation, and given only as
          much weight as it has earned.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The second discipline is the test. In this room, a question is
          treated as testable only when the test can be named — the
          measurement that would settle it, the observation that would
          overturn it, the experiment someone could actually run. A question
          that cannot name its test is still welcome in the conversation; it
          is simply held honestly, as philosophy or as intuition, rather than
          dressed up as science.
        </p>
      </section>

      <section aria-labelledby="hx-capabilities">
        <h2
          id="hx-capabilities"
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
          A note on honesty: HyperX is an{" "}
          <strong className="font-semibold text-foreground">
            exploration companion, not a laboratory
          </strong>{" "}
          — it helps shape and sharpen understanding, but empirical truth is
          settled by experiment, not by conversation.
        </p>
      </aside>

      <section aria-labelledby="hx-cta" className="mt-12 text-center">
        <h2 id="hx-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Bring a question worth keeping.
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
