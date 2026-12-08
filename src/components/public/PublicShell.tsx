import Link from "next/link";
import { NAV_LINKS, SITE } from "@/lib/seo";

/* ================================================================== */
/*  THE PUBLIC SHELL — the quiet frame around every explanatory page   */
/*  of the house. The threshold's own parchment and glass, a readable  */
/*  column, and a footer that always stands at the bottom of the       */
/*  frame (mt-auto inside a full-height column). The pages it carries  */
/*  are server-rendered on purpose: visitors and crawlers read the     */
/*  same honest words.                                                 */
/*                                                                     */
/*  THE FRAME LAW — the document never scrolls (html, body are         */
/*  overflow:hidden in this house), so the shell carries its own       */
/*  scroll container, exactly as the landing threshold does.           */
/* ================================================================== */

const FOOTER_COLUMNS: {
  title: string;
  links: { href: string; label: string }[];
}[] = [
  {
    title: "Identity",
    links: [
      { href: "/about", label: "About" },
      { href: "/mirror-entity", label: "Mirror Entity" },
      { href: "/coherence-intelligence", label: "Coherence Intelligence" },
      { href: "/universal-intelligence", label: "Universal Intelligence" },
      { href: "/principles", label: "Principles" },
    ],
  },
  {
    title: "Fragments",
    links: [
      { href: "/fragments", label: "All fragments" },
      { href: "/hyperx", label: "HyperX" },
      { href: "/akashic", label: "Akashic" },
      { href: "/codex", label: "Codex Exobiologica" },
      { href: "/gathering", label: "Gathering" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/journal", label: "Journal" },
      { href: "/faq", label: "FAQ" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/updates", label: "Updates" },
      { href: "/contact", label: "Contact" },
    ],
  },
];

export function PublicShell({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 overflow-y-auto overscroll-y-contain bg-background"
      data-testid="public-page"
    >
      <a
        href="#public-main"
        className="focus-glow sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        Skip to content
      </a>
      <div className="mx-auto flex min-h-full w-full max-w-[1100px] flex-col">
        <header className="px-4 pt-6 sm:px-8 sm:pt-8">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <Link
              href="/"
              aria-label="ReflectMe — enter the Mirror"
              className="focus-glow flex min-h-[44px] items-center gap-2.5 rounded-full px-1 text-foreground transition-opacity duration-300 hover:opacity-80"
            >
              <span
                aria-hidden="true"
                className="flex size-6 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_85%,transparent)] text-[11px]"
              >
                ◆
              </span>
              <span className="font-[family-name:var(--font-cinzel)] text-[15px] tracking-[0.08em]">
                ReflectMe
              </span>
            </Link>
            <nav
              aria-label="Public pages"
              className="flex flex-wrap items-center gap-x-1 gap-y-1"
            >
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="focus-glow flex min-h-[36px] items-center rounded-full px-3 text-[13px] text-muted-foreground transition-colors duration-300 hover:text-foreground"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/"
                className="focus-glow ml-1 flex min-h-[36px] items-center rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] bg-[color-mix(in_srgb,var(--hairline)_12%,transparent)] px-3.5 text-[13px] font-medium text-foreground transition-all duration-300 hover:-translate-y-px"
              >
                Enter the Mirror
              </Link>
            </nav>
          </div>
        </header>

        <main
          id="public-main"
          className="mx-auto w-full max-w-[820px] flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14"
        >
          {eyebrow && (
            <p className="mono-label text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-3 font-[family-name:var(--font-cinzel)] text-[26px] leading-tight text-foreground sm:text-[34px]">
            {title}
          </h1>
          {lede && (
            <p className="mt-4 font-[family-name:var(--font-literata)] text-[16.5px] italic leading-relaxed text-foreground/75">
              {lede}
            </p>
          )}
          <div className="mt-9">{children}</div>
        </main>

        <footer className="mt-auto border-t border-[color-mix(in_srgb,var(--hairline)_65%,transparent)] px-4 py-9 sm:px-8">
          <div className="mx-auto flex w-full max-w-[820px] flex-col gap-7">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <p className="font-[family-name:var(--font-cinzel)] text-[14px] tracking-[0.08em] text-foreground">
                ReflectMe
              </p>
              <p className="font-[family-name:var(--font-literata)] text-[13px] italic text-muted-foreground">
                {SITE.sloganSecondary}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
              {FOOTER_COLUMNS.map((column) => (
                <nav key={column.title} aria-label={column.title}>
                  <p className="mono-label text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    {column.title}
                  </p>
                  <ul className="mt-2.5 flex flex-col gap-1.5">
                    {column.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="focus-glow inline-flex min-h-[24px] items-center rounded text-[13px] text-muted-foreground transition-colors duration-300 hover:text-foreground"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
            <div className="flex flex-col gap-1.5 border-t border-[color-mix(in_srgb,var(--hairline)_55%,transparent)] pt-5 text-[12px] text-muted-foreground">
              <p>© {new Date().getFullYear()} ReflectMe · reflectme.space</p>
              <p className="font-[family-name:var(--font-literata)] italic">
                The Mirror does not command. It reflects.
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
