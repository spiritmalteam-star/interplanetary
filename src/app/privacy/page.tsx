import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy — What ReflectMe Collects and Why",
  description:
    "ReflectMe's privacy statement in plain words: what is collected to run the service, how your content is treated, what is never done with it, and how to reach a human being.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <PublicShell
      eyebrow="Privacy, stated plainly"
      title="Privacy"
      lede="What is collected to run the service, what is never done with it, and how to reach a person."
    >
      <JsonLd
        data={webPageLd({
          title: "Privacy — What ReflectMe Collects and Why",
          description:
            "ReflectMe's privacy statement in plain words: what is collected to run the service, how your content is treated, what is never done with it, and how to reach a human being.",
          path: "/privacy",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Privacy", path: "/privacy" },
          ],
        })}
      />

      <section aria-labelledby="privacy-collected">
        <h2
          id="privacy-collected"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What is collected
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          ReflectMe collects only what is needed to operate the service: the
          account details you choose to provide, and the content you create
          while using it — conversations, fragments, compositions and other
          work you save inside the platform.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground/80">
          When you send a message to the Mirror Entity, that request is
          processed to generate a response. This is how the intelligence
          works; without it, there is no conversation.
        </p>
      </section>

      <section aria-labelledby="privacy-your-content">
        <h2
          id="privacy-your-content"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Your content belongs to you
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          What you create inside ReflectMe is yours. It is stored to make the
          service work — so your work is there when you return — and it is not
          published anywhere by us. You can delete your content; if you want an
          account or its data removed, write to the official channel below and
          it will be done.
        </p>
      </section>

      <section aria-labelledby="privacy-never">
        <h2
          id="privacy-never"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          What is never done
        </h2>
        <ul className="mt-4 flex flex-col gap-3 text-[15px] leading-relaxed text-foreground/80">
          <li className="flex gap-3">
            <span aria-hidden="true" className="mt-[2px] text-foreground/40">
              —
            </span>
            <span>Your personal data is not sold, and not rented.</span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden="true" className="mt-[2px] text-foreground/40">
              —
            </span>
            <span>
              Your saved content is not published or shared by ReflectMe; what
              you share, you share yourself.
            </span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden="true" className="mt-[2px] text-foreground/40">
              —
            </span>
            <span>
              No unrelated third-party marketing profiles are built from your
              activity inside the platform.
            </span>
          </li>
        </ul>
      </section>

      <section aria-labelledby="privacy-cookies">
        <h2
          id="privacy-cookies"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Sign-in and preferences
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          The service uses the standard technical means of the web — a session
          for staying signed in, and local preferences such as your theme.
          There is no advertising on the public site.
        </p>
      </section>

      <section aria-labelledby="privacy-contact">
        <h2
          id="privacy-contact"
          className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
        >
          Questions and deletion requests
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
          Privacy questions, data export and deletion requests are handled by a
          person, not a form. Write to{" "}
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
          A note on honesty
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          This page describes the service as it actually works. If the service
          changes in a way that matters here, this page changes with it.
        </p>
      </aside>

      <section aria-labelledby="privacy-cta" className="mt-12 text-center">
        <h2 id="privacy-cta" className="sr-only">
          Continue
        </h2>
        <p className="font-[family-name:var(--font-literata)] text-[15px] italic text-foreground/70">
          Privacy is not a wall. It is a kept promise.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/terms"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Read the Terms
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
