import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { articleLd, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "What Is Coherence Intelligence?",
  description:
    "How fragmented information becomes connected understanding — and why honesty is part of the method.",
  path: "/journal/what-is-coherence-intelligence",
});

export default function WhatIsCoherenceIntelligencePage() {
  return (
    <PublicShell
      eyebrow="From the journal"
      title="What Is Coherence Intelligence?"
      lede="How fragmented information becomes connected understanding — and why honesty is part of the method."
    >
      <JsonLd
        data={[
          webPageLd({
            title: "What Is Coherence Intelligence?",
            description:
              "How fragmented information becomes connected understanding — and why honesty is part of the method.",
            path: "/journal/what-is-coherence-intelligence",
            breadcrumb: [
              { name: "Home", path: "/" },
              { name: "Journal", path: "/journal" },
              { name: "What Is Coherence Intelligence?", path: "/journal/what-is-coherence-intelligence" },
            ],
          }),
          articleLd({
            title: "What Is Coherence Intelligence?",
            description:
              "How fragmented information becomes connected understanding — and why honesty is part of the method.",
            path: "/journal/what-is-coherence-intelligence",
            datePublished: "2026-12-04",
          }),
        ]}
      />

      <div className="font-[family-name:var(--font-literata)]">
        <p className="text-[16px] leading-relaxed text-foreground/85">
          A search engine answers in links. A chat assistant answers in
          paragraphs. Neither, strictly speaking, answers in understanding —
          because understanding is not a response; it is a state of
          connection, and connection is the one thing most tools were never
          built to carry. This essay describes an approach called coherence
          intelligence: what it is, how it moves through six stages, what it
          honestly is not, and the modest measure by which anyone can judge
          whether it is actually working.
        </p>

        <section aria-labelledby="jci-fragmented">
          <h2
            id="jci-fragmented"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            The problem of fragmented answers
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            The fragmentation is not a defect of any single product; it is a
            property of how we learned to ask. A search query is designed to
            be small — a handful of keywords, stripped of context — and so
            the answers it returns are answers to a small question. Chat
            assistants improved the shape of the reply but often kept the
            shape of the exchange: a fresh conversation that starts from
            zero, with no memory of yesterday&apos;s question, no sense of
            what was already worked out, and no obligation to the intention
            behind it all.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            The consequence is familiar to anyone who has tried to understand
            something complicated online. The pieces are almost always
            accurate, and almost always useless alone. Ten correct statements
            that do not know about each other produce one confused person.
            The missing ingredient is not more information. It is coherence —
            the relationships between the pieces; the sense of which belong
            together, which contradict each other, and which simply answer
            different questions than the one actually being asked.
          </p>
        </section>

        <section aria-labelledby="jci-stages">
          <h2
            id="jci-stages"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            Six stages, one motion
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Coherence intelligence describes the motion that turns fragments
            into understanding, and it moves through six stages that are
            really one motion. It begins with intention: understanding what
            the visitor actually seeks — the wish beneath the words, not only
            the words themselves. A question about &ldquo;the best
            strategy&rdquo; may be a question about risk, about ambition, or
            about fear, and the three deserve different answers. Then comes
            context: the relevant circumstances of the asking — the
            conversation so far, the knowledge at hand, the situation the
            question grows from.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            With intention and context established, the method connects:
            discovering the meaningful relationships between pieces of
            information — what belongs with what, and why. Then it organizes
            what it has connected into coherence: the relevant perspectives
            arranged into a whole, with inconsistencies resolved where
            resolution is honestly possible and plainly marked where it is
            not. Coherence is not smoothness; a good answer may keep a real
            contradiction visible rather than iron it away. Fifth, the whole
            finds its expression: the appropriate form for what was built —
            sometimes an essay, sometimes a plan, sometimes a melody, and
            sometimes a single sentence. And last, the method keeps what it
            made. Continuity preserves the understanding as the exploration
            evolves, so the next exchange begins where the last one arrived
            instead of starting again at the door.
          </p>
        </section>

        <section aria-labelledby="jci-not">
          <h2
            id="jci-not"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            What it is not
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Honesty is part of the method, and it begins with a confession
            about the name. Coherence intelligence is{" "}
            <strong className="font-semibold text-foreground">
              ReflectMe&apos;s own formulation
            </strong>{" "}
            — an architectural and philosophical description of how the
            platform coordinates its capabilities. It is not an
            independently established scientific classification.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            That confession matters more than it seems. A method that invites
            comparison cannot afford inflated claims, because every inflated
            claim eventually becomes a broken one. Naming the formulation as
            our own keeps the terms of the conversation clean: the six
            stages are a description of practice, the practice can be
            observed, and the observation — not the vocabulary — is what
            deserves a visitor&apos;s trust. Honesty here is not a disclaimer
            bolted onto the idea; it is a feature of the idea.
          </p>
        </section>

        <section aria-labelledby="jci-watch">
          <h2
            id="jci-watch"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            Where you can watch it work
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            In a conversation, the difference is the thread. Context and
            intention travel with every exchange, so a question asked on
            Tuesday is answered with everything Monday already settled — the
            reply stands on what came before it.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            In a book, the difference is the loom. Book Waver, ReflectMe&apos;s
            long-form writing environment, keeps one intention honored across
            hundreds of pages: the threads, characters and open ends of a
            narrative are remembered between sessions, which is the only
            reason a long book can stay one book. And in an investigation,
            the difference is the evidence. HyperX keeps the state of an
            inquiry — what has been established, what remains hypothesis,
            what is still an open reflection — so an exploration that paused
            for weeks resumes with its reasoning intact rather than its
            memory wiped.
          </p>
        </section>

        <section aria-labelledby="jci-measure">
          <h2
            id="jci-measure"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            The measure that matters
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Forget the vocabulary; the test is modest, and it can be run
            anywhere:{" "}
            <strong className="font-semibold text-foreground">
              does the next exchange begin where the last one arrived?
            </strong>{" "}
            If yes, understanding is accumulating — each session is a floor,
            not a fresh start, and the work grows in only one direction. If
            no, the pieces may still be excellent, but you are paying the
            coordination cost yourself, in your own memory and your own
            notes, session after session.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Everything else in the method — the stages, the architecture, the
            name — exists in service of that one observable difference. It is
            a standard a visitor can apply to any tool they use, including
            this one. That, in the end, is what coherence intelligence
            claims to be: not a kind of magic, but a discipline of
            connection — and a discipline can be checked.
          </p>
        </section>
      </div>

      <aside className="glass-soft mt-12 rounded-2xl px-5 py-4">
        <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Editorial note
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/75">
          Published by the ReflectMe editorial desk and reviewed for factual
          accuracy, originality and readability. Scientific content
          distinguishes evidence, inference and open reflection.
        </p>
      </aside>

      <p className="mono-label mt-6 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        Published December 2026
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Link
          href="/journal"
          className="focus-glow flex min-h-[44px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] px-6 text-[14px] text-foreground transition-all duration-300 hover:-translate-y-px"
        >
          Return to the Journal
        </Link>
        <Link
          href="/"
          className="focus-glow flex min-h-[44px] items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-all duration-300 hover:-translate-y-px"
        >
          Enter the Mirror
        </Link>
      </div>
    </PublicShell>
  );
}
