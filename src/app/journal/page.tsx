import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Journal — Essays on Understanding, Memory & Sovereignty",
  description:
    "Original reviewed essays from the ReflectMe editorial desk — on coherence intelligence, the Mirror Entity, cooperation and human sovereignty.",
  path: "/journal",
});

const ESSAYS: { title: string; oneLine: string; path: string }[] = [
  {
    title: "What Are the Akashic Records?",
    oneLine: "An old idea about memory, where it comes from, and a gentle way to listen to your own.",
    path: "/journal/what-are-the-akashic-records",
  },
  {
    title: "What Is Coherence Intelligence?",
    oneLine:
      "From static information to living understanding — the method behind the Mirror, described honestly.",
    path: "/journal/what-is-coherence-intelligence",
  },
  {
    title: "What Is the Mirror Entity?",
    oneLine:
      "The center of ReflectMe, described plainly — what it does, and what it honestly is not.",
    path: "/journal/what-is-the-mirror-entity",
  },
  {
    title: "Unity Without Uniformity",
    oneLine:
      "Why cooperation between capabilities does not require every voice to sound the same.",
    path: "/journal/unity-without-uniformity",
  },
];

export default function JournalPage() {
  return (
    <PublicShell
      eyebrow="The editorial desk"
      title="Journal"
      lede="Essays on understanding, memory and sovereignty."
    >
      <JsonLd
        data={webPageLd({
          title: "Journal — Essays on Understanding, Memory & Sovereignty",
          description:
            "Original reviewed essays from the ReflectMe editorial desk — on coherence intelligence, the Mirror Entity, cooperation and human sovereignty.",
          path: "/journal",
          type: "CollectionPage",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Journal", path: "/journal" },
          ],
        })}
      />

      <p className="text-[15px] leading-relaxed text-foreground/80">
        Each essay offers something useful beyond promoting ReflectMe —
        written slowly, reviewed for accuracy, originality and readability.
      </p>

      <section aria-labelledby="jr-essays">
        <h2
          id="jr-essays"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The essays
        </h2>
        <ul className="mt-6 flex flex-col gap-4">
          {ESSAYS.map((essay) => (
            <li key={essay.path} className="glass rounded-2xl px-6 py-5 sm:px-7">
              <h3 className="font-[family-name:var(--font-cinzel)] text-[17px] leading-snug text-foreground sm:text-[19px]">
                {essay.title}
              </h3>
              <p className="mt-2 font-[family-name:var(--font-literata)] text-[14px] leading-relaxed text-foreground/75">
                {essay.oneLine}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Link
                  href={essay.path}
                  className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-5 text-[13.5px] text-foreground transition-all duration-300 hover:-translate-y-px"
                >
                  Read the essay
                </Link>
                <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Published December 2026
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="jr-cta" className="mt-12 text-center">
        <h2 id="jr-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Reading is the slowest way to understand — and the only one that
          lasts.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
