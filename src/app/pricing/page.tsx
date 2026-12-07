import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

/* A truthful status page: pricing is being finalized. It carries no
   invented tiers and no invented dates, and stays out of the search
   index (noIndex) until real pricing can be published — while the page
   itself answers anyone who walks to the door. */
export const metadata: Metadata = pageMetadata({
  title: "Pricing — Being Finalized",
  description:
    "ReflectMe's pricing is being finalized. Nothing is for sale on this page yet; when pricing opens, it will be stated here, plainly.",
  path: "/pricing",
  noIndex: true,
});

export default function PricingPage() {
  return (
    <PublicShell
      eyebrow="A status, stated plainly"
      title="Pricing"
      lede="Pricing is being finalized. Nothing is for sale on this page yet — and when that changes, it will be stated here, plainly."
    >
      <JsonLd
        data={webPageLd({
          title: "Pricing — Being Finalized",
          description:
            "ReflectMe's pricing is being finalized. Nothing is for sale on this page yet; when pricing opens, it will be stated here, plainly.",
          path: "/pricing",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ],
        })}
      />

      <section aria-labelledby="pricing-status">
        <h2
          id="pricing-status"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          The honest state of things
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The platform is open to explore. Plans and prices have not been
          finalized, so no tiers, no trials and no payment options are shown
          here — nothing invented to fill the space.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground/80">
          When pricing opens, this page becomes the one official place where
          it is stated: what is free, what is paid, and what each plan
          includes.
        </p>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          If you have a question
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          The official written channel is{" "}
          <a
            href="mailto:support@reflectme.space"
            className="text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_75%,transparent)] underline-offset-4 hover:decoration-foreground"
          >
            support@reflectme.space
          </a>{" "}
          — named on the{" "}
          <Link
            href="/contact"
            className="text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_75%,transparent)] underline-offset-4 hover:decoration-foreground"
          >
            Contact
          </Link>{" "}
          page.
        </p>
      </aside>

      <section aria-labelledby="pricing-cta" className="mt-12 text-center">
        <h2 id="pricing-cta" className="sr-only">
          Continue
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          A price not yet stated is simply not yet stated.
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
