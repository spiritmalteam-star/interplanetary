import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { pageMetadata } from "@/lib/seo";
import { DeletionPanel } from "./DeletionPanel";

/* /account-deletion — THE WEB DOOR TO LEAVE (founder, 2026-12-13): the page the app stores link to (Google Play's account deletion
   requirement), so anyone can delete their ReflectMe account and its data without reinstalling the app. */

export const metadata: Metadata = pageMetadata({
  title: "Delete Your ReflectMe Account",
  description: "How to delete your ReflectMe account and the data that belongs to it — from the app, from this page, or by email.",
  path: "/account-deletion",
});

export default function AccountDeletionPage() {
  return (
    <PublicShell eyebrow="ReflectMe · account" title="Delete your account" lede="You are always free to leave. Here is how, and what happens to your data.">
      <section aria-labelledby="del-how">
        <h2 id="del-how" className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]">
          Three ways
        </h2>
        <ol className="ml-5 mt-4 list-decimal space-y-2 text-[15px] leading-relaxed text-foreground/80">
          <li>
            In the app or on reflectme.space: open <strong>Profile → Security → Delete my account</strong>.
          </li>
          <li>Right here, below, if you are signed in on this browser.</li>
          <li>
            By email: write to{" "}
            <a className="underline underline-offset-4" href="mailto:support@reflectme.space?subject=Delete%20my%20ReflectMe%20account">
              support@reflectme.space
            </a>{" "}
            from the address of your account, and we will delete it within 30 days.
          </li>
        </ol>
        <DeletionPanel />
      </section>

      <section aria-labelledby="del-what">
        <h2 id="del-what" className="mt-12 font-[family-name:var(--font-cinzel)] text-[20px] text-foreground sm:text-[24px]">
          What is deleted, and what is kept
        </h2>
        <ul className="ml-5 mt-4 list-disc space-y-2 text-[15px] leading-relaxed text-foreground/80">
          <li>Deleted: your name, email, password or Google sign-in, picture and settings; your conversations and learning trees; your songs, books, works and saved memory.</li>
          <li>Kept, anonymous: records of payments and credits, only as long as tax and accounting law requires, no longer linked to your name or email.</li>
          <li>Remaining credits are lost. An active membership must be cancelled first, so you are never charged again.</li>
          <li>Guest conversations live only in your browser; clear your browser&apos;s site data to remove them.</li>
        </ul>
        <p className="mt-6 text-[15px] text-foreground/80">
          Read more in our{" "}
          <Link className="underline underline-offset-4" href="/privacy">
            Privacy policy
          </Link>
          .
        </p>
      </section>
    </PublicShell>
  );
}
