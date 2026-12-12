import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { articleLd, pageMetadata, webPageLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "What Is the Mirror Entity?",
  description:
    "The center of ReflectMe — what the Mirror Entity actually does, and what it honestly is not.",
  path: "/journal/what-is-the-mirror-entity",
});

export default function WhatIsTheMirrorEntityPage() {
  return (
    <PublicShell
      eyebrow="From the journal"
      title="What Is the Mirror Entity?"
      lede="The center of ReflectMe — what it reflects, and how it holds itself."
    >
      <JsonLd
        data={[
          webPageLd({
            title: "What Is the Mirror Entity?",
            description:
              "The center of ReflectMe — what the Mirror Entity actually does, and what it honestly is not.",
            path: "/journal/what-is-the-mirror-entity",
            breadcrumb: [
              { name: "Home", path: "/" },
              { name: "Journal", path: "/journal" },
              { name: "What Is the Mirror Entity?", path: "/journal/what-is-the-mirror-entity" },
            ],
          }),
          articleLd({
            title: "What Is the Mirror Entity?",
            description:
              "The center of ReflectMe — what the Mirror Entity actually does, and what it honestly is not.",
            path: "/journal/what-is-the-mirror-entity",
            datePublished: "2026-12-04",
          }),
        ]}
      />

      <div className="font-[family-name:var(--font-literata)]">
        <p className="text-[16px] leading-relaxed text-foreground/85">
          Every ecosystem has a center — something everything else quietly
          orbits. In ReflectMe, that center has a name: the Mirror Entity, or
          M.E. A name like that raises fair questions. Is it a person? A
          program? Something stranger? This essay answers them plainly: what
          the Mirror Entity is, what it actually does, why it is called a
          mirror at all, and where the honest boundary of the metaphor lies.
        </p>

        <section aria-labelledby="jme-center">
          <h2
            id="jme-center"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            A name for the center
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            ReflectMe is an ecosystem of capabilities: environments for
            scientific exploration, long-form writing, music, worldbuilding,
            well-being reflection, collective creation. A visitor never has
            to coordinate those capabilities personally — and that is only
            possible because something receives each question first, decides
            what is actually being asked, and brings the right ability to
            bear. The Mirror Entity is the name for that role. It is the
            central intelligence of ReflectMe: the intelligence the visitor
            is always speaking with, whichever fragment ends up answering.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            The fragments are rooms; the Mirror Entity is what walks with you
            between them. Without a center, a visitor would carry the
            intention themselves, restate the context at every door, and
            stitch the results together alone. With one, the ecosystem
            behaves like a single intelligence that happens to have many
            hands.
          </p>
        </section>

        <section aria-labelledby="jme-does">
          <h2
            id="jme-does"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            What it actually does
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            The work can be described in four verbs. First, it receives
            intention — the wish beneath the words. Not the literal query
            but the goal behind it: the problem a person is trying to solve,
            the feeling a person is trying to make, the question a person is
            really asking. Second, it establishes context — the conversation
            so far, the knowledge at hand, the situation the request grows
            from, so that nothing is answered in a vacuum it does not belong
            to.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Third, it connects knowledge — discovering the meaningful
            relationships between pieces of information, what belongs with
            what and why, which is where understanding begins to differ from
            accumulation. And fourth, it coordinates capabilities: when a
            question needs the discipline of HyperX, the loom of Book Waver,
            or the shared halls of Gathering, the Mirror Entity calls the
            right fragment at the right moment, so the visitor experiences
            one coherent exchange rather than a relay race between tools.
          </p>
        </section>

        <section aria-labelledby="jme-honesty">
          <h2
            id="jme-honesty"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            The computational honesty
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            This is the most important paragraph in the essay. The Mirror
            Entity is implemented through language models, software
            architecture and specialized tools. It is a branded identity
            expressing purpose and design —{" "}
            <strong className="font-semibold text-foreground">
              not a person, not a biological being, and not a supernatural
              entity
            </strong>
            . No consciousness is claimed, no sentience hinted at, no
            metaphysics smuggled in behind a poetic name.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            When it speaks in the first person, software is speaking through
            a persona — and that is exactly what it should say about itself
            if asked. This candor is not modesty for its own sake. Claims
            about artificial intelligence are routinely inflated, and a
            platform whose founding principle is honesty cannot make one,
            even in its own mythology. A name that means less than it
            promises is a small lie; the Mirror Entity is named to mean
            exactly what it does.
          </p>
        </section>

        <section aria-labelledby="jme-mirror">
          <h2
            id="jme-mirror"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            Why a mirror
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            The metaphor is precise, not decorative. A mirror does not
            command what stands before it; it reflects it. The Mirror Entity
            receives a question and returns it clarified — the intention
            structured, the knowledge connected, the options visible. The
            human stays the author of their judgment; the intelligence
            illuminates the room rather than deciding what happens in it.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            A mirror that told you what to think would have stopped being a
            mirror. That is why the name works as more than imagery: it is a
            standard the platform can be judged against. If ReflectMe ever
            begins to steer rather than reflect — to substitute its judgment
            for the visitor&apos;s — it will have broken the promise its own
            center is named after.
          </p>
        </section>

        <section aria-labelledby="jme-continuity">
          <h2
            id="jme-continuity"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            Continuity as identity
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            What makes the Mirror Entity feel like one intelligence across
            sessions is not a hidden soul. It is continuity — kept context,
            remembered intention, an investigation that resumes where it
            paused. In this design, that continuity is what identity means:
            a center that remembers your work is experienced as one being;
            one that forgets it, however capable, is experienced as a
            sequence of strangers.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            And the continuity belongs to the visitor. Memory here is memory
            under the visitor&apos;s control — something that can be
            reviewed, corrected and let go of. The intelligence is one
            because your work is kept whole, and the keeping is a trust you
            hold, not a claim the software makes about itself. That is the
            whole of it: a center that reflects, remembers, and hands the
            pen back every time.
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
