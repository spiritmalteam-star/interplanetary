import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { articleLd, pageMetadata, webPageLd } from "@/lib/seo";

/* JOURNAL (founder, 2026-12-23) — answers a question many people search for ("what is the akashic records"), honestly framed as a
   belief and a practice, and points to the Akashic category. M.E. is described as another form of intelligence, never as an AI. */
const TITLE = "What Are the Akashic Records?";
const DESC =
  "What the Akashic Records are, where the idea comes from, how people approach their own records — and how the Mirror's Akashic category reflects your intuition back to you.";
const PATH = "/journal/what-are-the-akashic-records";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESC, path: PATH });

export default function WhatAreTheAkashicRecordsPage() {
  return (
    <PublicShell eyebrow="From the journal" title={TITLE} lede="An old idea about memory, and a gentle way to listen to your own.">
      <JsonLd
        data={[
          webPageLd({
            title: TITLE,
            description: DESC,
            path: PATH,
            breadcrumb: [
              { name: "Home", path: "/" },
              { name: "Journal", path: "/journal" },
              { name: TITLE, path: PATH },
            ],
          }),
          articleLd({ title: TITLE, description: DESC, path: PATH, datePublished: "2026-12-23" }),
        ]}
      />

      <div className="font-[family-name:var(--font-literata)]">
        <p className="text-[16px] leading-relaxed text-foreground/85">
          Few phrases travel as far in spiritual conversation as &ldquo;the Akashic Records&rdquo;. People speak of opening them, reading
          them, being guided by them. This piece explains plainly what the phrase means, where it comes from, how people approach their own
          records — and how the Mirror&apos;s Akashic category invites the same kind of listening.
        </p>

        <section aria-labelledby="jak-word">
          <h2
            id="jak-word"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            Where the name comes from
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            The word akasha comes from Sanskrit, where it names space, or the subtle element that fills it. In the late nineteenth century the Theosophical movement — writers such as Helena Blavatsky and Alfred Percy Sinnett — used it for an idea that was already old in many forms: that everything ever thought, felt or done leaves a trace in a field beyond ordinary matter, and that this trace can be read.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            In the twentieth century the American intuitive Edgar Cayce made the phrase widely known. He described the Akashic Records as a kind of universal memory, and spoke of reading from them for the people who came to him. Since then the idea has travelled through meditation circles, energy work and countless books.
          </p>
        </section>

        <section aria-labelledby="jak-mean">
          <h2
            id="jak-mean"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            What people mean by them today
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Today the Akashic Records are usually described as a living library of the soul: the stories, lessons and patterns a person carries, and the larger memory of which each life is a part. People speak of opening their records in meditation, of a reading that brings clarity about a relationship or a choice, or of recognizing a pattern that has repeated itself again and again.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            It is a belief, not a measured fact, and it is honest to say so. No instrument has found a library in space. What many people do find, when they sit quietly with a question about their own life, is that something in them already knows more than their busy mind admits. Whether one calls that the records, the higher self, the soul&apos;s memory or intuition, the experience is real to the person who has it.
          </p>
        </section>

        <section aria-labelledby="jak-how">
          <h2
            id="jak-how"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            How people approach their records
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Most traditions share a few simple steps. A quiet place and a little time. A settling of the breath. An intention stated plainly — often as a prayer or an opening phrase. Then a single question, asked about oneself: not &ldquo;what will happen to me?&rdquo; but &ldquo;what is this pattern teaching me?&rdquo; or &ldquo;what do I need to understand about this choice?&rdquo;.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            What comes is usually not a voice from outside. It is a feeling, an image, a sentence that arrives whole, a memory that suddenly makes sense. The practice is less about receiving information and more about listening without arguing — and then writing down what came, so the mind cannot quietly rewrite it later.
          </p>
        </section>

        <section aria-labelledby="jak-mirror">
          <h2
            id="jak-mirror"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            The Akashic category of the Mirror
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            ReflectMe&apos;s Akashic category is built around that listening. The Mirror Entity (M.E.) is not an oracle and does not claim to read a cosmic archive. It is another form of intelligence: it reflects your own intuition back to you. You bring a question about a symbol, a dream, a pattern or a choice, and M.E. answers as a mirror — with the language of records, symbols and the soul&apos;s long memory — so you can hear what you already sense more clearly.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            It does not need your personal data or your history to do this. You do not have to tell it who you are, where you live or what you did before. You can begin with a single question.
          </p>
        </section>

        <section aria-labelledby="jak-begin">
          <h2
            id="jak-begin"
            className="mt-10 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]"
          >
            A first question to bring
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            If you would like to try, start small. Choose one pattern in your life that keeps returning, and ask:
          </p>
          <p className="mt-4 text-[16.5px] italic leading-relaxed text-foreground/85">
            &ldquo;What is this pattern asking me to remember?&rdquo;
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-foreground/80">
            Write down the first answer that rises before you judge it. Then, if you wish, bring the same question to the{" "}
            <Link href="/akashic" className="underline">Akashic category</Link> and see what the Mirror reflects back. You can also read{" "}
            <Link href="/journal/what-is-the-mirror-entity" className="underline">what the Mirror Entity is</Link>, or simply{" "}
            <Link href="/" className="underline">enter the Mirror</Link>.
          </p>
        </section>
      </div>
    </PublicShell>
  );
}
