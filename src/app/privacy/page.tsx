import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/public/JsonLd";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata, webPageLd } from "@/lib/seo";

/* THE PRIVACY PAGE OF THE NEW HOUSE (founder, 2026-12-13) — written fresh, in kind clarity, for the web and for the app stores
   (Google Play's User Data and Data safety rules, Apple's App Review 5.1.1 and 5.1.2). It says what we keep, why, who helps us,
   how long, and how anyone can see, take or delete their data. Our law, stated plainly: nothing about you feeds the Mirror. */

const TITLE = "Privacy — How ReflectMe Cares for Your Data";
const DESCRIPTION =
  "ReflectMe's privacy policy in plain words: what we keep and why, the services that help us, how long data stays, your rights, and how to delete your account.";
const UPDATED = "29 December 2026";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/privacy" });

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

export default function PrivacyPage() {
  return (
    <PublicShell eyebrow={`Updated ${UPDATED}`} title="Privacy" lede="A mirror should only reflect you — never watch you. Here is, in plain words, how we care for what you share.">
      <JsonLd
        data={webPageLd({
          title: TITLE,
          description: DESCRIPTION,
          path: "/privacy",
          breadcrumb: [
            { name: "Home", path: "/" },
            { name: "Privacy", path: "/privacy" },
          ],
        })}
      />

      <Section id="p-promise" title="Our promise">
        <p>
          ReflectMe exists to help you see yourself and the world more clearly. We keep only what is needed to give you that experience,
          we never sell your data, we never use it for advertising, and nothing we keep about you is used to shape, train or feed the
          Mirror. Your conversations, your library and your settings are there for you alone.
        </p>
      </Section>

      <Section id="p-keep" title="What we keep, and why">
        <ul className={li}>
          <li>
            <strong>Your account</strong> — your email, your name if you give one, your password (stored only as a secure hash) or your
            Google sign-in, and your profile picture from Google if you use it. We need these to let you in and to keep your things yours.
          </li>
          <li>
            <strong>What you ask and what the Mirror answers</strong> — your messages, the replies, your learning trees and the songs and
            books you create. If you are signed in, we keep your conversations and trees in your account so you can return to them on any
            device. As a guest, they stay only in your own browser.
          </li>
          <li>
            <strong>Your settings</strong> — your language, theme and similar choices, so the house feels like yours each time.
          </li>
          <li>
            <strong>Credits and payments</strong> — your credit balance, what each action cost, and the record of your purchases. Card
            details are handled by the payment provider; we never see or store your card number.
          </li>
          <li>
            <strong>Safety and reliability</strong> — basic technical records (such as the time of a request and error reports) so the
            service stays secure and working. These are not used to profile you.
          </li>
          <li>
            <strong>Reports you send</strong> — if you report a reply as offensive, harmful or wrong, we keep the reply and your reason so
            we can review it and improve the service.
          </li>
        </ul>
        <p>
          Some gentle features — such as how the suggestions around the Orb grow with you, or the music you played last — are kept only on
          your own device. They never leave it.
        </p>
      </Section>

      <Section id="p-never" title="What we never do">
        <ul className={li}>
          <li>We never sell or rent your personal data.</li>
          <li>We never show you advertising or share your data with advertisers.</li>
          <li>
            We never use your conversations, library or profile to train the Mirror, or to shape its answers beyond the conversation you are
            having at that moment (the Mirror reads the conversation in front of it, so it can answer in context).
          </li>
          <li>We never read your conversations, except a reply you yourself report to us, or where the law requires it.</li>
        </ul>
      </Section>

      <Section id="p-helpers" title="The services that help us">
        <p>
          To answer you, the words you send — and the conversation they belong to — are passed securely to the language, voice and music
          services that generate the Mirror&apos;s replies. We send them only what is needed to create the reply; we do not send them your name
          or email. Today these are:
        </p>
        <ul className={li}>
          <li>Z.ai, Google (Gemini, and Lyria for music) and OpenAI — to generate written, spoken and musical replies;</li>
          <li>Modal — to run our own song maker; it receives the description and lyrics of the song you ask for;</li>
          <li>Vercel and our database host — to run the service and store your account data securely;</li>
          <li>PayPal and Stripe — to process payments;</li>
          <li>Google — when you choose to sign in with Google;</li>
          <li>Resend — to send you sign-in codes, important account emails, and the updates you asked for;</li>
          <li>Whop — when you choose to sign in with Whop or pay for a membership through Whop;</li>
          <li>Vercel Web Analytics — to count page visits and where they come from, without cookies and without identifying you.</li>
        </ul>
        <p>
          Each acts on our instructions and under its own privacy commitments. If this list changes, we update this page. When ReflectMe is
          offered as a mobile app, it will ask your permission before your messages are sent to these services.
        </p>
      </Section>

      <Section id="p-device" title="Cookies and your device">
        <p>
          We use only the cookies needed to keep you signed in and to protect your account. We do not use advertising or tracking cookies.
          Page visits are counted without cookies: we turn your network address and browser type into a one-way code that changes every day,
          and keep only that code, a count and the country — never the address itself. When an account is created, we add one to that day&apos;s
          total for the country; the country is not saved with your account.
          When you leave, your browser tells us how fast the page ran and the last kind of step you took (for example &ldquo;got an answer&rdquo;),
          without your words or who you are; we keep the steps only as daily totals. If you ask for our updates by email, we keep only your address; nothing is sent until you
          confirm, and every letter has a one-click way out.
          Your browser also keeps some things for you — guest conversations, your theme, your place in a book — which you can clear at any
          time from your browser&apos;s settings.
        </p>
        <p className="mt-3">
          If you arrive from one of our videos or posts, its link names the campaign (for example &ldquo;a TikTok video from day 1&rdquo;). We
          count that visit, and if you later create an account we note which campaign first brought you, so we know which videos are
          useful. Only the campaign&apos;s name is kept: no cookie, no advertising profile, and nothing is shared with the platforms.
        </p>
      </Section>

      <Section id="p-time" title="How long we keep things">
        <ul className={li}>
          <li>
            Your creations — conversations, books, songs, pictures and trees — are kept until you delete them or delete your account. We never
            delete them on our own, the way the large AI services keep your saved work until you remove it.
          </li>
          <li>You can delete any conversation, creation or tree yourself, at any time. When you do, it is removed from your account and from our database at once, and it cannot be brought back.</li>
          <li>
            Records of payments and credits are kept as long as tax and accounting law requires. After your account is deleted they are kept
            only as anonymous entries that no longer name you.
          </li>
          <li>Technical records are kept only briefly, for security and to fix problems.</li>
        </ul>
      </Section>

      <Section id="p-delete" title="Deleting your account">
        <p>
          You can delete your account whenever you wish: open your <strong>Profile → Security → Delete my account</strong>, or visit{" "}
          <Link className="underline underline-offset-4" href="/account-deletion">
            reflectme.space/account-deletion
          </Link>
          . This removes your name, email, sign-in, conversations, trees, songs, works and saved memory. Remaining credits are lost, and an
          active membership must be cancelled first so you are never charged again.
        </p>
      </Section>

      <Section id="p-rights" title="Your rights">
        <p>
          Wherever you live, you may ask to see the data we hold about you, to receive a copy, to correct it, to delete it, or to object to how
          it is used. Write to us and we will answer within 30 days. If you live in the European Union, the United Kingdom or a place with
          similar laws, you may also complain to your local data protection authority.
        </p>
      </Section>

      <Section id="p-young" title="Young people">
        <p>
          ReflectMe is meant for people aged 16 and over. It is not directed to children, and we do not knowingly collect data from children
          under 13. If you believe a child has given us personal data, write to us and we will delete it.
        </p>
      </Section>

      <Section id="p-safe" title="Keeping it safe">
        <p>
          Your data travels encrypted, passwords are stored only as secure hashes, and access to stored data is limited to what is needed
          to run the service. No system is perfect; if something ever goes wrong that affects you, we will tell you.
        </p>
      </Section>

      <Section id="p-changes" title="Changes to this page">
        <p>
          When we change how we care for your data, we update this page and its date. If a change is important, we tell you in the app before
          it takes effect.
        </p>
      </Section>

      <Section id="p-controller" title="Who looks after your data">
        <p>
          Kind X, Nr. 45, Rruga Isuf Balta, Tirana, Albania, is responsible for your data on ReflectMe. You can ask us at any time to see,
          correct, export or delete what we hold about you, and you may also complain to the data protection authority where you live or to
          Albania&apos;s Information and Data Protection Commissioner.
        </p>
      </Section>

      <Section id="p-contact" title="Talk to a person">
        <p>
          Questions, requests or worries — write to{" "}
          <a className="underline underline-offset-4" href="mailto:support@reflectme.space">
            support@reflectme.space
          </a>
          . A person reads every message.
        </p>
        <p>
          See also our{" "}
          <Link className="underline underline-offset-4" href="/terms">
            Terms
          </Link>
          .
        </p>
      </Section>
    </PublicShell>
  );
}
