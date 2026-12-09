import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Updates — Verified Product Developments",
  description:
    "Verified developments in the ReflectMe ecosystem — what has actually shipped, stated plainly.",
  path: "/updates",
});

/* Every entry below has shipped and is visible in the platform.
   No dates are claimed; the order is the narrative order of the house. */
const UPDATES: { title: string; body: string }[] = [
  {
    title: "The streaming glass",
    body: "Long answers now arrive as a living reveal, sentence by sentence, instead of appearing at once.",
  },
  {
    title: "Natural Albanian",
    body: "The Mirror speaks shqip with particular care for natural phrasing and grammar, not mechanical translation.",
  },
  {
    title: "The fragments as a front door",
    body: "The specialized intelligence ecosystem opens as a full-screen mosaic, each fragment carrying its own living portal.",
  },
  {
    title: "Speak with a civilization",
    body: "Codex Exobiologica conversations now walk the metered door with honest usage records.",
  },
  {
    title: "Journey memory",
    body: "A reusable hierarchical creative memory keeps intention, units and open threads across long creations.",
  },
  {
    title: "The Invisible Guardian",
    body: "An advisory structural observer watches long creations for loops, tics and motif fatigue, protecting declared refrains.",
  },
  {
    title: "Image creation retired",
    body: "The brushes have been set down by the founder's decision: image generation is disabled across the platform, and the word carries the sight.",
  },
];

export default function UpdatesPage() {
  return (
    <PublicShell
      eyebrow="Verified developments"
      title="Updates"
      lede="What has actually shipped, stated plainly."
    >
      <JsonLd
        data={webPageLd({
          title: "Updates — Verified Product Developments",
          description:
            "Verified developments in the ReflectMe ecosystem — what has actually shipped, stated plainly.",
          path: "/updates",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Updates", path: "/updates" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          Every entry here has shipped and is visible in the platform — no
          roadmaps dressed as releases.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The rule of this page
        </figcaption>
      </figure>

      <section aria-labelledby="updates-log">
        <h2 id="updates-log" className="sr-only">
          The record of shipped developments
        </h2>
        <ul className="mt-6 flex flex-col gap-3">
          {UPDATES.map((update) => (
            <li
              key={update.title}
              className="glass rounded-2xl px-5 py-4 sm:px-6"
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-[15.5px] font-semibold text-foreground">
                  {update.title}
                </h3>
                <span className="mono-label shrink-0 rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-2.5 py-1 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                  Live
                </span>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {update.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="updates-cta" className="mt-12 text-center">
        <h2 id="updates-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Each of these is easier to recognize than to describe.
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
