import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Invent — Creative Engineering & Invention Exploration",
  description:
    "Invent is ReflectMe's collaborative environment for exploring inventions, technical concepts, design possibilities and practical solutions — with materials, cost and physics taken seriously.",
  path: "/invent",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "From annoyance to concept",
    body: "A daily irritation turned over until it becomes a problem statement — the first and most honest act of invention.",
  },
  {
    name: "Naming, mechanism, first test",
    body: "An idea given a name, a mechanism that explains how it would work, and a first test that would show whether it does.",
  },
  {
    name: "Constraints taken seriously",
    body: "Materials, cost and physics treated as collaborators, not obstacles — a design that ignores them is a sketch, not an invention.",
  },
  {
    name: "Ideas as systems, not slogans",
    body: "A concept examined whole — moving parts, failure modes, trade-offs — so it can be improved rather than merely admired.",
  },
];

export default function InventPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Invent"
      lede="From spark to mechanism, with the forge's own honesty."
    >
      <JsonLd
        data={webPageLd({
          title: "Invent — Creative Engineering & Invention Exploration",
          description:
            "A collaborative environment for exploring inventions, technical concepts, design possibilities and practical solutions.",
          path: "/invent",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Invent", path: "/invent" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A collaborative environment for exploring inventions, technical
          concepts, design possibilities and practical solutions.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="iv-forge">
        <h2
          id="iv-forge"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The forge&apos;s own honesty
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Real invention begins long before the breakthrough — it begins with
          an annoyance, examined carefully enough to become a problem. Invent
          is the room where that examination happens: an idea is named, given
          a mechanism that says how it would actually work, and handed a
          first test that would show whether it does. Nothing in this room is
          expected to be magic; everything is expected to be buildable.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Constraints are the craft. Materials have limits, budgets have
          limits, physics does not negotiate — and a design that takes those
          seriously is worth ten that ignore them. Ideas are examined as
          systems rather than slogans: what carries load, what fails first,
          what it costs, what trade-offs it makes. That is how a spark
          becomes a mechanism, and a mechanism becomes something a person
          could actually make.
        </p>
      </section>

      <section aria-labelledby="iv-capabilities">
        <h2
          id="iv-capabilities"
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

      <section aria-labelledby="iv-cta" className="mt-12 text-center">
        <h2 id="iv-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Bring the annoyance. The mechanism is waiting to be found.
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
