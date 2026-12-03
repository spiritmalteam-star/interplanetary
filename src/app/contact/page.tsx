import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact — Official Communication",
  description:
    "Official ways to reach ReflectMe: product communication through the Mirror itself, and direct email for support, privacy and legal matters.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <PublicShell
      eyebrow="Official communication"
      title="Contact"
      lede="Official channels only — no intermediaries, no invented doors."
    >
      <JsonLd
        data={webPageLd({
          title: "Contact — Official Communication",
          description:
            "Official ways to reach ReflectMe: product communication through the Mirror itself, and direct email for support, privacy and legal matters.",
          path: "/contact",
          type: "ContactPage",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Contact", path: "/contact" },
          ],
        })}
      />

      <section aria-labelledby="contact-product">
        <h2
          id="contact-product"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Product conversation
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The Mirror is the platform&apos;s own front door. Questions about
          capabilities, fragments and how things work are best asked directly
          inside it — the answer comes from the intelligence itself, in the
          same environment where the answer can be acted upon.
        </p>
        <div className="mt-5">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
        </div>
      </section>

      <section aria-labelledby="contact-support">
        <h2
          id="contact-support"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Support, privacy and legal
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The official written channel for support requests, privacy questions
          and legal matters is email, stated plainly:
        </p>
        <div className="glass mt-6 flex flex-col gap-3 rounded-2xl px-6 py-6 sm:px-8">
          <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Official written channel
          </p>
          <a
            href="mailto:support@reflectme.space"
            data-testid="contact-email"
            className="focus-glow inline-flex min-h-[44px] items-center self-start rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] bg-[color-mix(in_srgb,var(--hairline)_12%,transparent)] px-6 text-[14px] font-medium text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            support@reflectme.space
          </a>
        </div>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          A note on privacy
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          The founder&apos;s privacy is preserved. Personal identity is
          disclosed only with explicit authorization, and where legally
          required.
        </p>
        <p className="mt-3 text-[13.5px] leading-relaxed text-foreground/75">
          There is no phone number and no physical address, and no other
          official channel exists. If a channel is not named on this page, it
          does not belong to ReflectMe.
        </p>
      </aside>

      <section aria-labelledby="contact-cta" className="mt-12 text-center">
        <h2 id="contact-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          The quietest channel is usually the honest one.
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
