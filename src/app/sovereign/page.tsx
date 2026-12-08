import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

/* This page is honest about being early: it is no-indexed until
   Sovereign Access truly opens. */
export const metadata: Metadata = pageMetadata({
  title: "Sovereign Access — Bring Your Own Intelligence",
  description:
    "The Sovereign Access direction: connecting your own provider keys to ReflectMe. In development — not yet available.",
  path: "/sovereign",
  noIndex: true,
});

export default function SovereignPage() {
  return (
    <PublicShell
      eyebrow="The direction"
      title="Sovereign Access"
      lede="Bring your own intelligence. In development — not yet available."
    >
      <JsonLd
        data={webPageLd({
          title: "Sovereign Access — Bring Your Own Intelligence",
          description:
            "The Sovereign Access direction: connecting your own provider keys to ReflectMe. In development — not yet available.",
          path: "/sovereign",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Sovereign Access", path: "/sovereign" },
          ],
        })}
      />

      <aside className="glass rounded-2xl px-6 py-6 sm:px-8">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Status
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-foreground/85">
          <strong className="font-semibold text-foreground">
            In development
          </strong>{" "}
          — Sovereign Access cannot be purchased or activated yet. This page
          describes the direction honestly before it opens.
        </p>
      </aside>

      <section aria-labelledby="sv-vision">
        <h2
          id="sv-vision"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The vision
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The direction is simple to state: bring your own intelligence.
          Sovereign Access is designed to let a visitor connect their own
          provider keys to ReflectMe — your keys, your providers, your costs —
          inside one reflective environment. The Mirror and its fragments
          remain the interface; the underlying exchange of intelligence becomes
          transparent and yours.
        </p>
      </section>

      <section aria-labelledby="sv-why">
        <h2
          id="sv-why"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Why it matters
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          ReflectMe is built on the principle of{" "}
          <strong className="font-semibold text-foreground">
            intelligence without dependency on a single provider
          </strong>
          . Coordinating complementary capabilities through shared context is
          an architectural choice; depending on one company&apos;s goodwill is
          not. Sovereign Access extends that principle from the platform to the
          visitor: what you connect, you control. The wider vision it belongs
          to is described on the{" "}
          <Link
            href="/universal-intelligence"
            className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Universal Intelligence
          </Link>{" "}
          page.
        </p>
      </section>

      <section aria-labelledby="sv-costs">
        <h2
          id="sv-costs"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What it will mean for costs and control
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The intended shape of the exchange is transparency. You decide which
          providers to connect, which conversations to keep local and which
          capabilities to route where — and the costs follow the connections
          you chose, visibly. Nothing is advertised as available before it
          truly is; until Sovereign Access opens, this page remains an honest
          description of a direction, not a product.
        </p>
      </section>

      <section aria-labelledby="sv-cta" className="mt-12 text-center">
        <h2 id="sv-cta" className="sr-only">
          Continue
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Until then, the honest page is the only honest promise.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/faq"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Read the FAQ
          </Link>
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
