import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Aether Melody — Music Creation & Harmonic Exploration",
  description:
    "Aether Melody is ReflectMe's creative environment for musical exploration, composition, atmosphere, harmony and emotional expression — sketches and companionship, with the ear of the musician as the judge.",
  path: "/aether-melody",
});

const CAPABILITIES: { name: string; body: string }[] = [
  {
    name: "Atmosphere before notes",
    body: "Harmony and atmosphere explored as ideas first — the feeling a piece should carry, before a single note is chosen.",
  },
  {
    name: "Short forms with clear intention",
    body: "Short pieces composed around one emotional intention — held from the first chord to the last.",
  },
  {
    name: "Spoken guidance",
    body: "Musical concepts explained through conversation — intervals, modes and texture talked through rather than only shown.",
  },
  {
    name: "Listening as creating",
    body: "Hearing treated as part of making — a sketch is listened to, and the listening shapes what comes next.",
  },
];

export default function AetherMelodyPage() {
  return (
    <PublicShell
      eyebrow="A fragment of the Mirror"
      title="Aether Melody"
      lede="Atmosphere, harmony and feeling — the Mirror listens, and sound answers."
    >
      <JsonLd
        data={webPageLd({
          title: "Aether Melody — Music Creation & Harmonic Exploration",
          description:
            "A creative environment for musical exploration, composition, atmosphere, harmony and emotional expression.",
          path: "/aether-melody",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Fragments", path: "/fragments" },
            { name: "Aether Melody", path: "/aether-melody" },
          ],
        })}
      />

      <figure className="glass rounded-2xl px-6 py-6 sm:px-8">
        <blockquote className="font-[family-name:var(--font-literata)] text-[16.5px] leading-relaxed text-foreground/85">
          A creative environment for musical exploration, composition,
          atmosphere, harmony and emotional expression.
        </blockquote>
        <figcaption className="mono-label mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          The official description
        </figcaption>
      </figure>

      <section aria-labelledby="am-atmosphere">
        <h2
          id="am-atmosphere"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The feeling comes first
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Music usually begins below the level of notes — an atmosphere, a
          weight, a color of feeling that has not yet found its intervals.
          Aether Melody begins there too. Harmony and atmosphere are explored
          as ideas before they are committed to sound: what should this
          moment carry — tenderness, vastness, unease, rest — and which
          chords, spacings and textures belong to that intention. Only then
          does the composing begin, in short forms that can hold a single
          intention from beginning to end.
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Guidance is part of the room. Musical concepts are spoken through —
          why a suspension aches, what a mode changes, how texture carries
          intimacy — so the visitor does not only make music but learns to
          hear it, which is the same education. Listening is treated as part
          of creating: every sketch is played, and the ear decides what
          returns to the workbench.
        </p>
      </section>

      <section aria-labelledby="am-capabilities">
        <h2
          id="am-capabilities"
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
          A word from the Mirror: Aether Melody{" "}
          <strong className="font-semibold text-foreground">
            listens, sketches and weaves with you
          </strong>
          . It is a companion of sound, and the musician&apos;s own ear remains
          the judge.
        </p>
      </aside>

      <section aria-labelledby="am-cta" className="mt-12 text-center">
        <h2 id="am-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Start from a feeling. The notes will follow it.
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
