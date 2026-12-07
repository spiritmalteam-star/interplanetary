"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Compass, UserRound, X } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { glassClick } from "@/lib/mirror/glass-audio";

/* THE HOUSE INDEX — the Mirror is the door now, so the house's ordinary
   rooms are reached from inside it.

   The conventional landing page no longer stands between the visitor and the
   Mirror. Everything it used to carry stays reachable, by hand and by reader:
   - an always-present, visually hidden heading, summary and navigation (for
     screen readers, search engines and anyone without a pointer);
   - one labelled entrance in the mosaic's corner cluster that opens the same
     list as a crystal sheet: profile and sign-in, the Gathering, About us (the
     in-house page that carries the legal and privacy information), the welcome
     tour, the public pages and the long introduction.
   Real links are real links (a tap navigates); the in-house rooms are the same
   handlers the rest of the house already calls. */

export const HOUSE_PAGES: { href: string; label: string }[] = [
  { href: "/principles", label: "Principles" },
  { href: "/faq", label: "FAQ" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/mirror-entity", label: "Mirror Entity" },
  { href: "/coherence-intelligence", label: "Coherence Intelligence" },
  { href: "/universal-intelligence", label: "Universal Intelligence" },
  { href: "/fragments", label: "All fragments" },
  { href: "/journal", label: "Journal" },
  { href: "/updates", label: "Updates" },
  { href: "/contact", label: "Contact" },
];

/** what a reader or a crawler finds first: who this is, and where everything lives.
    THE HERO WEARS HER OWN NAME — the official SEO sentence lives in the
    metadata alone; the page's own heading is the entity's name. */
export function HouseSemantic() {
  return (
    <div className="sr-only" data-testid="house-semantic">
      <h1>The Mirror Entity</h1>
      <p>A living mirror for reflection, creativity, and a shifting Earth.</p>
      <nav aria-label="ReflectMe — the house">
        <ul>
          <li><Link href="/about">About</Link></li>
          {HOUSE_PAGES.map((p) => (
            <li key={p.href}><Link href={p.href}>{p.label}</Link></li>
          ))}
          <li><Link href="/?landing=1">The long introduction</Link></li>
        </ul>
      </nav>
    </div>
  );
}

/** the corner entrance and its sheet */
export function HouseIndex({ chipClass, labelled }: { chipClass: string; labelled?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const chip = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const me = useMirror((s) => s.me);
  const known = me && me.email && !me.email.startsWith("anon:");

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        chip.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const act = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const st = () => useMirror.getState();

  return (
    <>
      <button
        ref={chip}
        type="button"
        data-testid="house-index"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("The house — profile, about, principles and more")}
        title={t("The house")}
        onClick={() => {
          glassClick(2);
          setOpen((v) => !v);
        }}
        className={chipClass}
      >
        <Compass className="h-4 w-4" aria-hidden="true" />
        {labelled && <span className="sh-label">{t("The house")}</span>}
      </button>
      {open && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="fixed inset-0 z-[11] cursor-default bg-black/30"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label={t("The house")}
            data-testid="house-sheet"
            data-crystal-room="house"
            className="hi-sheet"
          >
            <svg className="hi-sheet__rim" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="hiRim" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#ffe9b8" />
                  <stop offset="0.38" stopColor="#c5a6ff" />
                  <stop offset="0.52" stopColor="#ffffff" />
                  <stop offset="0.78" stopColor="#ffd08a" />
                  <stop offset="1" stopColor="#b99bff" />
                </linearGradient>
              </defs>
              <polygon points="5,0.6 99.4,1.8 96,93 87,99.4 0.6,95.5 1.6,9" fill="none" stroke="url(#hiRim)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="hi-sheet__body">
              <div className="hi-sheet__head">
                <h2>{t("The house")}</h2>
                <button type="button" className="rm-pill rm-pill--icon" aria-label={t("Close")} onClick={() => setOpen(false)}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="hi-sheet__rooms">
                <button ref={first} type="button" className="rm-pill" data-testid="house-profile" onClick={act(() => st().openProfilePage())}>
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  {known ? t("Your profile") : t("Profile and sign in")}
                </button>
                <button type="button" className="rm-pill" data-testid="house-gathering" onClick={act(() => st().openGatheringPortal())}>
                  {t("The Gathering")}
                </button>
                <button type="button" className="rm-pill" data-testid="house-system" onClick={act(() => st().openToolTab("system"))}>
                  {t("System — how institutions and societies work")}
                </button>
                <button type="button" className="rm-pill" data-testid="house-about" onClick={act(() => st().openAbout())}>
                  {t("About us, privacy and terms")}
                </button>
                <button type="button" className="rm-pill" data-testid="house-tour" onClick={act(() => st().openTour())}>
                  {t("Welcome tour")}
                </button>
              </div>
              <nav aria-label={t("The house — pages")} className="hi-sheet__pages">
                {HOUSE_PAGES.map((p) => (
                  <Link key={p.href} href={p.href} className="rm-chip">
                    {t(p.label)}
                  </Link>
                ))}
                <Link href="/?landing=1" className="rm-chip" data-testid="house-landing">
                  {t("The long introduction")}
                </Link>
              </nav>
            </div>
          </div>
        </>
      )}
    </>
  );
}
