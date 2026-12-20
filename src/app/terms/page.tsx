import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

/* THE TERMS OF THE NEW HOUSE (founder, 2026-12-13) — written fresh, in kind clarity, coherent with the app stores (Google Play and
   the App Store: generated content and how to report it, in-app purchases, account deletion). They say what ReflectMe is, what
   we ask of you, how credits work, and what the Mirror is — and is not. */

const TITLE = "Terms — The Agreement Between You and ReflectMe";
const DESCRIPTION =
  "ReflectMe's terms in plain words: what the Mirror is and is not, your content, credits and purchases, respectful use, reporting, and how to leave.";
const UPDATED = "13 December 2026";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/terms" });

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]">
        {title}
      </h2>
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-foreground/80">{children}</div>
    </section>
  );
}

const li = "ml-5 list-disc space-y-2";

export default function TermsPage() {
  return (
    <PublicShell eyebrow={`Updated ${UPDATED}`} title="Terms" lede="A short, honest agreement — so you always know what ReflectMe offers, what we ask of you, and how to leave.">
      <JsonLd
        data={webPageLd({
          title: TITLE,
          description: DESCRIPTION,
          path: "/terms",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Terms", path: "/terms" },
          ],
        })}
      />

      <Section id="t-welcome" title="Welcome">
        <p>
          ReflectMe (reflectme.space and its apps) is a place to reflect, learn and create with the Mirror Entity — through conversation,
          focused scopes, learning trees, books and music. By using ReflectMe you agree to these terms and to our{" "}
          <Link className="underline underline-offset-4" href="/privacy">
            Privacy policy
          </Link>
          . If you do not agree, please do not use the service.
        </p>
      </Section>

      <Section id="t-mirror" title="What the Mirror is — and is not">
        <p>
          The Mirror&apos;s replies, books, trees and songs are generated automatically from what you write. They are offered for
          reflection, learning and creativity. They can be incomplete or mistaken, so please use your own judgement.
        </p>
        <p>
          The Mirror is not a doctor, therapist, lawyer or financial adviser, and nothing it says replaces professional advice or emergency
          help. If you are in danger or crisis, please contact your local emergency services or a crisis line right away.
        </p>
      </Section>

      <Section id="t-account" title="Your account">
        <ul className={li}>
          <li>You must be at least 16 years old to use ReflectMe.</li>
          <li>Keep your sign-in safe; you are responsible for what happens through your account.</li>
          <li>You may use ReflectMe as a guest; your guest conversations then stay only on your device.</li>
          <li>
            You can delete your account at any time from <strong>Profile → Security → Delete my account</strong> or at{" "}
            <Link className="underline underline-offset-4" href="/account-deletion">
              reflectme.space/account-deletion
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section id="t-content" title="Your content">
        <p>
          What you write and what you create with the Mirror is yours to use, keep and share, as far as the law allows. You give us only the
          permission needed to run the service for you — to process your messages, show you your replies and keep your history if you choose.
          We do not use your content to advertise or to train the Mirror.
        </p>
        <p>Because replies are generated, similar words may be offered to others; we cannot promise that a reply is unique to you.</p>
        <p>
          Your creations are kept in your account until you delete them; we do not delete them on our own. A creation you delete is removed at
          once and cannot be restored, so download anything you wish to keep elsewhere before deleting it.
        </p>
      </Section>

      <Section id="t-use" title="Respectful use">
        <p>Please do not use ReflectMe to:</p>
        <ul className={li}>
          <li>harm, harass, threaten or deceive anyone, or impersonate a real person;</li>
          <li>create sexual content involving minors, or any content that exploits or endangers children;</li>
          <li>create content that is illegal, hateful, violent, or that encourages self-harm or dangerous acts;</li>
          <li>break the law, infringe others&apos; rights, or create malicious code or fraudulent documents;</li>
          <li>attack, overload or try to get around the service&apos;s security or limits.</li>
        </ul>
        <p>We may pause or close accounts that break these terms, and we will tell you why whenever we can.</p>
      </Section>

      <Section id="t-report" title="Reporting a reply">
        <p>
          Every reply of the Mirror has a small flag. If a reply is offensive, harmful or wrong, touch the flag and choose a reason — you never
          need to leave the app. We read every report and use them to make the Mirror safer and truer. You can also write to us at any time.
        </p>
      </Section>

      <Section id="t-credits" title="Credits, memberships and purchases">
        <ul className={li}>
          <li>Some actions use credits — for example a message in a scope, an answer in a learning tree, a page of a book, or a song.</li>
          <li>The price of an action is shown in the app before you use it. Prices may change; a change never affects credits already spent.</li>
          <li>Credits have no cash value, cannot be transferred, and are lost if your account is deleted.</li>
          <li>
            How long credits last: credits you buy last for one year from the day you buy them. Credits that come with a membership last
            while your membership is active and end when the membership ends. When you use credits, the ones that end soonest are used
            first (membership credits, then the oldest bought credits). Credits you held before 20 December 2026 do not end.
          </li>
          <li>
            When you buy credits or a membership in a mobile app, the purchase is handled by Apple&apos;s App Store or Google Play and follows their
            terms, including their refund rules. On the web, payments are handled by our payment providers.
          </li>
          <li>Memberships renew until you cancel. You can cancel at any time, and you keep what you paid for until the period ends.</li>
          <li>If something you paid for did not work, write to us and we will make it right.</li>
          <li>
            Payments are non-refundable, except where the law requires a refund. Credits are delivered immediately: before you pay, you ask for
            immediate delivery and accept that credits you use cannot be refunded.
          </li>
          <li>
            Within 14 days of a web payment, you can ask for a refund of the credits from that payment that you have not used. The refund is the
            value of those unused credits, minus the payment fee PayPal charged on your payment (PayPal does not return that fee). If the unused
            credits are worth less than that fee, there is nothing to refund. Credits you used, and membership periods you used, are not refunded.
          </li>
          <li>
            To ask, open your profile&apos;s purchases and choose the payment: it shows the exact amount you can ask for. We review every request.
            When a refund is approved, PayPal returns the money to the way you paid, and the unused credits that payment gave you are removed.
          </li>
          <li>Nothing in these terms limits any right you have under the consumer law that applies to you.</li>
        </ul>
      </Section>

      <Section id="t-service" title="The service itself">
        <p>
          We work to keep ReflectMe available, kind and safe, but it is offered as it is, and it may sometimes pause or change. We may add,
          change or retire features; if a change takes away something you paid for, we will offer a fair remedy.
        </p>
        <p>
          As far as the law allows, ReflectMe is not liable for indirect losses, or for decisions you make based on the Mirror&apos;s replies.
          Nothing in these terms limits rights you have as a consumer that cannot be limited by law.
        </p>
      </Section>

      <Section id="t-changes" title="Changes to these terms">
        <p>
          When we change these terms we update this page and its date. If a change is important, we tell you in the app before it takes effect.
          Continuing to use ReflectMe after that means you accept the new terms.
        </p>
      </Section>

      <Section id="t-who" title="Who we are">
        <p>
          ReflectMe is offered by Kind X, Nr. 45, Rruga Isuf Balta, Tirana, Albania. These terms are governed by the law of Albania. If you
          live elsewhere, you keep the consumer protections your own country&apos;s law gives you, and you may bring a claim where you live.
        </p>
      </Section>

      <Section id="t-contact" title="Talk to a person">
        <p>
          Questions about these terms — write to{" "}
          <a className="underline underline-offset-4" href="mailto:support@reflectme.space">
            support@reflectme.space
          </a>
          . A person reads every message.
        </p>
      </Section>
    </PublicShell>
  );
}
