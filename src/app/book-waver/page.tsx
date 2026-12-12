import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Book Waver — Intelligent Long-Form Book Creation",
  description:
    "Book Waver is ReflectMe's long-form creative writing environment — preserving intention, narrative continuity, character development and creative freedom across extended literary journeys.",
  path: "/book-waver",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "One clear intention",
    body: "A book is begun from a single stated intention — and that intention is carried, not drifted from, across hundreds of pages.",
  },
  {
    name: "The loom remembers",
    body: "Threads, characters and open ends stay woven: continuity is preserved across sessions, so page one hundred honors page one.",
  },
  {
    name: "The reader's own pace",
    body: "Spreads, prefetch and unhurried rereading — the finished book is read at the pace of the person reading it.",
  },
  {
    name: "The author keeps creative freedom",
    body: "The author's direction is never overridden: the environment proposes, remembers and weaves, but the story belongs to its writer.",
  },
  {
    name: "Structure serves the story",
    body: "Chapters, lengths and pacing bend to what the narrative needs — never the reverse.",
  },
];

export default function BookWaverPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Book Waver"
      lede="One intention, carried across hundreds of pages — the Mirror keeps the thread."
    >
      <JsonLd
        data={webPageLd({
          title: "Book Waver — Intelligent Long-Form Book Creation",
          description:
            "A long-form creative writing environment designed to preserve intention, narrative continuity, character development and creative freedom throughout extended literary journeys.",
          path: "/book-waver",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Book Waver", path: "/book-waver" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A long-form creative writing environment designed to preserve
          intention, narrative continuity, character development and creative
          freedom throughout extended literary journeys.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="bw-loom">
        <h2
          id="bw-loom"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The loom and the threads
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Long books are not lost at the ending; they are lost in the middle —
          a character whose voice quietly changed, a thread left dangling, an
          intention that page eighty forgot. Book Waver is built against that
          slow erosion. Like a loom, it holds the warp of the whole book
          while weaving the weft of each new passage: the threads, the
          characters, the open ends are remembered, so continuity is a
          property of the environment rather than a burden on the writer&apos;s
          memory.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The finished volume keeps its face in words. Book Waver no longer
          paints fabricated covers for the books it makes — a book is not
          disguised as something else, because what it says it is, it is.
          The reader meets the work the same way: at their own pace, spread
          by spread, with rereading welcomed rather than punished.
        </p>
      </section>

      <section aria-labelledby="bw-capabilities">
        <h2
          id="bw-capabilities"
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

      <section aria-labelledby="bw-cta" className="mt-12 text-center">
        <h2 id="bw-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Begin with one intention. The loom will help you keep it.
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
