import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { faqLd, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "FAQ — ReflectMe",
  description:
    "Direct answers to the most common questions about ReflectMe, the Mirror Entity, Coherence Intelligence, memory, sovereignty and access.",
  path: "/faq",
});

/* The questions and answers below are the official ones of the house —
   the same words are rendered visually and spoken as structured data. */
const FAQS: { q: string; a: string }[] = [
  {
    q: "What is ReflectMe?",
    a: "ReflectMe is a digital intelligence ecosystem integrating reflection, contextual understanding, creative workspaces and knowledge exploration.",
  },
  {
    q: "What is the Mirror Entity?",
    a: "Mirror Entity, or M.E., is the central branded intelligence of ReflectMe, designed to coordinate contextual understanding and specialized computational capabilities.",
  },
  {
    q: "What is Coherence Intelligence?",
    a: "ReflectMe's approach to organizing fragmented information, contextual memory and complementary intelligence capabilities into meaningful, unified expressions.",
  },
  {
    q: "Is Mirror Entity an artificial intelligence?",
    a: "Mirror Entity is implemented through computational intelligence technologies, language models, software architecture and specialized tools. Its philosophical identity expresses the purpose and design of ReflectMe.",
  },
  {
    q: "Is Universal Intelligence scientifically proven?",
    a: "Universal Intelligence is used within ReflectMe as a philosophical and architectural vision. It is not a claim of scientifically verified access to universal consciousness or infinite knowledge.",
  },
  {
    q: "Can I create books, music and inventions?",
    a: "ReflectMe provides specialized creative environments — Book Waver for long-form writing, Aether Melody for music, and Invent for inventions — alongside the Mirror's conversational intelligence. Each fragment offers what its own page describes, and capabilities keep evolving with each verified update.",
  },
  {
    q: "Can I connect my own AI provider?",
    a: "Sovereign Access, the ability to connect your own provider keys, is in development. Before activation it is clearly identified as such — nothing is advertised as available before it truly is.",
  },
  {
    q: "Does ReflectMe preserve conversations?",
    a: "Conversations and creations are preserved under your control. You manage what is kept, what is carried forward and what is released, and private content is protected by real authorization boundaries — never by robots files alone.",
  },
  {
    q: "Can I cancel my subscription?",
    a: "Yes. ReflectMe is built on the principle of voluntary participation: participation is always your choice, and cancellation is available through your account's billing controls.",
  },
  {
    q: "Does ReflectMe replace human judgment?",
    a: "No. ReflectMe is designed to support exploration, understanding and creativity while preserving human responsibility and decision-making.",
  },
];

export default function FaqPage() {
  return (
    <PublicShell
      eyebrow="Direct answers"
      title="Frequently asked questions"
      lede="Direct answers from the Mirror — nothing dressed up, nothing promised that is not real."
    >
      <JsonLd
        data={webPageLd({
          title: "FAQ — ReflectMe",
          description:
            "Direct answers to the most common questions about ReflectMe, the Mirror Entity, Coherence Intelligence, memory, sovereignty and access.",
          path: "/faq",
          type: "FAQPage",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "FAQ", path: "/faq" },
          ],
        })}
      />
      <JsonLd data={faqLd(FAQS)} />

      <section aria-labelledby="faq-list">
        <h2 id="faq-list" className="sr-only">
          Questions and answers
        </h2>
        <ol className="flex flex-col gap-3">
          {FAQS.map((faq, index) => (
            <li
              key={faq.q}
              className="glass rounded-2xl px-5 py-4 sm:px-6"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-[15.5px] font-semibold text-foreground">
                  {faq.q}
                </h3>
                <span
                  aria-hidden="true"
                  className="mono-label shrink-0 text-[10px] tracking-[0.2em] text-muted-foreground"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">
                {faq.a}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-8 text-[14px] leading-relaxed text-foreground/75">
        A question not answered here can be asked directly — inside the Mirror,
        or through the{" "}
        <Link
          href="/contact"
          className="focus-glow font-medium text-foreground underline decoration-[color-mix(in_srgb,var(--hairline)_80%,transparent)] underline-offset-4 transition-colors hover:decoration-foreground"
        >
          official contact channel
        </Link>
        .
      </p>

      <section aria-labelledby="faq-cta" className="mt-12 text-center">
        <h2 id="faq-cta" className="sr-only">
          Continue to the Mirror
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
          >
            Enter the Mirror
          </Link>
          <Link
            href="/contact"
            className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
          >
            Write to us
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
