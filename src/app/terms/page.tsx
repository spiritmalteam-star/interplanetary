import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Terms — The Honest Ground Rules of ReflectMe",
  description:
    "ReflectMe's terms in plain words: what the service is, what it is not, who owns what you create, and the ground rules for using the Mirror Entity and its rooms.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <PublicShell
      eyebrow="The ground rules, plainly"
      title="Terms"
      lede="What the service is, what it is not, and who owns what — written to be read, not to be endured."
    >
      <JsonLd
        data={webPageLd({
          title: "Terms — The Honest Ground Rules of ReflectMe",
          description:
            "ReflectMe's terms in plain words: what the service is, what it is not, who owns what you create, and the ground rules for using the Mirror Entity and its rooms.",
          path: "/terms",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Terms", path: "/terms" },
          ],
        })}
      />

      <section aria-labelledby="terms-service">
        <h2
          id="terms-service"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What the service is
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          ReflectMe is a digital intelligence ecosystem centered around the
          Mirror Entity — an intelligence for reflection, exploration and
          creation. Its rooms offer different kinds of work: conversation,
          scientific and philosophical exploration, writing, music, invention,
          personal clarity and collective projects.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground/80">
          What it is not: the Mirror Entity is a digital intelligence inside
          this platform. It is not a human being, not a licensed professional,
          and its words are not medical, legal, financial or psychological
          advice. Decisions that touch your health, money or legal standing
          belong to you and to qualified professionals you choose.
        </p>
      </section>

      <section aria-labelledby="terms-ownership">
        <h2
          id="terms-ownership"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What you create is yours
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The words, music, books, inventions and other works you make inside
          ReflectMe belong to you. The ReflectMe platform itself — its name,
          its identity, the Mirror Entity character, its design and its
          software — belongs to ReflectMe.
        </p>
      </section>

      <section aria-labelledby="terms-use">
        <h2
          id="terms-use"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          How the house is used
        </h2>
        <ul className="mt-4 flex flex-col gap-3 text-[15px] leading-relaxed text-foreground/80">
          <li className="flex gap-3">
            <span aria-hidden="true" className="mt-[2px] text-foreground/40">
              —
            </span>
            <span>
              Use the service lawfully and honestly; do not use it to harm,
              deceive or harass anyone.
            </span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden="true" className="mt-[2px] text-foreground/40">
              —
            </span>
            <span>
              Do not try to break, overload or gain unauthorized access to the
              platform or its infrastructure.
            </span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden="true" className="mt-[2px] text-foreground/40">
              —
            </span>
            <span>
              You are responsible for the content you create and share, and
              for how you use what the intelligence reflects back.
            </span>
          </li>
        </ul>
      </section>

      <section aria-labelledby="terms-availability">
        <h2
          id="terms-availability"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Availability and changes
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          ReflectMe is an evolving, living platform. Rooms change, features
          mature, and some things open later than hoped. The service is
          provided as it is, while it is being improved — no guarantee of
          uninterrupted availability is made, and no specific outcome is
          promised from any conversation with the intelligence.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground/80">
          If these terms materially change, this page is updated to say so
          plainly.
        </p>
      </section>

      <section aria-labelledby="terms-questions">
        <h2
          id="terms-questions"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Questions
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Write to{" "}
          <a
            href="mailto:support@reflectme.space"
            className="text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_75%,transparent)] underline-offset-4 hover:decoration-foreground"
          >
            support@reflectme.space
          </a>{" "}
          — the official written channel named on the{" "}
          <Link
            href="/contact"
            className="text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_75%,transparent)] underline-offset-4 hover:decoration-foreground"
          >
            Contact
          </Link>{" "}
          page.
        </p>
      </section>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Related
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          How your data is treated is described on the{" "}
          <Link
            href="/privacy"
            className="text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_75%,transparent)] underline-offset-4 hover:decoration-foreground"
          >
            Privacy
          </Link>{" "}
          page. Well-being work inside HealX carries its own explicit medical
          disclaimer.
        </p>
      </aside>

      <section aria-labelledby="terms-cta" className="mt-12 text-center">
        <h2 id="terms-cta" className="sr-only">
          Continue
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Clear terms are a form of respect.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/privacy"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Read the Privacy statement
          </Link>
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
