import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Manifest — Intention, Clarity & Personal Progression",
  description:
    "Manifest is ReflectMe's reflective environment connecting personal intention with visualization, decision-making, planning and practical action — intentions spoken clearly and carried into small, real steps.",
  path: "/manifest",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "A clear intention",
    body: "A worry or a wish shaped into one clear sentence — what is actually wanted, stated in words that can be acted on.",
  },
  {
    name: "Small, real steps",
    body: "Intention translated into the first moveable pieces — steps small enough to begin today and real enough to matter.",
  },
  {
    name: "Acted on, or awaited",
    body: "Reflection that distinguishes what can be acted on now from what must be awaited — patience where patience is the honest answer.",
  },
  {
    name: "Continuity",
    body: "The intention is remembered and revisited, not lost — an intention kept alive across visits rather than rewritten from zero.",
  },
];

export default function ManifestPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Manifest"
      lede="Speak the world you wish to make — then take the first step."
    >
      <JsonLd
        data={webPageLd({
          title: "Manifest — Intention, Clarity & Personal Progression",
          description:
            "A reflective environment connecting personal intention with visualization, decision-making, planning and practical action.",
          path: "/manifest",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Manifest", path: "/manifest" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A reflective environment connecting personal intention with
          visualization, decision-making, planning and practical action.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="mf-intention">
        <h2
          id="mf-intention"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Intention, spoken clearly
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Most intentions fail before they begin, because they were never
          actually spoken — a worry kept as a feeling, a wish kept as a mood.
          Manifest is where the speaking happens: a vague unrest is shaped,
          question by question, into one clear sentence about what is wanted.
          The clarity itself is already progress; a wish that can be said
          precisely is a wish that can be planned.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          And clarity is honest in both directions. Some parts of an
          intention can be acted on this week; some depend on timing, other
          people, or circumstances that must simply be awaited. Manifest
          keeps that distinction visible instead of pretending everything is
          a to-do list — and the intention itself is remembered, so the next
          visit continues the work rather than starting it over.
        </p>
      </section>

      <section aria-labelledby="mf-capabilities">
        <h2
          id="mf-capabilities"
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

      <section aria-labelledby="mf-cta" className="mt-12 text-center">
        <h2 id="mf-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Name the wish. Walk the first step.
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
