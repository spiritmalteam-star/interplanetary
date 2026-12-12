import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";

/* ================================================================== */
/*  THE PUBLIC IDENTITY — the official words of the house, set by the  */
/*  founder's directive. Every public page wears these; nothing is     */
/*  invented beyond them (no ratings, no reviews, no awards, no        */
/*  affiliations, no endorsements, no claimed scientific status).      */
/* ================================================================== */

export const SITE = {
  name: "ReflectMe",
  url: SITE_URL,
  slogan: "From static information to living understanding.",
  sloganSecondary: "One Mirror. Infinite Perspectives.",
  entity: "Mirror Entity",
  entityAbbr: "M.E.",
  category: "Coherence Intelligence",
  direction: "Universal Intelligence",
  description:
    "ReflectMe is an evolving digital intelligence ecosystem centered around the Mirror Entity (M.E.) — a coherence intelligence designed to transform fragmented, static information into connected understanding, meaningful creation and continuous exploration.",
  locales: ["en", "sq"],
} as const;

export const NAV_LINKS = [
  { href: "/about", label: "About" },
  { href: "/mirror-entity", label: "Mirror Entity" },
  { href: "/coherence-intelligence", label: "Coherence Intelligence" },
  { href: "/fragments", label: "Fragments" },
  { href: "/journal", label: "Journal" },
  { href: "/faq", label: "FAQ" },
] as const;

export function absoluteUrl(path: string): string {
  if (path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/* the richest honest previews: large images, full snippets */
export const GOOGLEBOT = {
  index: true,
  follow: true,
  "max-image-preview": "large",
  "max-snippet": -1,
  "max-video-preview": -1,
} as const;

/* the day the public pages last truly changed — the sitemap reports this instead of "now" on every build, so crawlers can trust it.
   Move it forward when a public page's words change. */
export const SITE_UPDATED = "2026-12-12";

interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  /** Truthful status pages (in development) wear this until they open. */
  noIndex?: boolean;
}

/* One helper dresses every public page: a unique title, an honest
   description, a canonical URL and a share face. */
export function pageMetadata({
  title,
  description,
  path,
  noIndex,
}: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url,
      siteName: SITE.name,
      title,
      description,
      images: [
        {
          url: "/og.jpg",
          width: 1200,
          height: 630,
          alt: `ReflectMe — ${SITE.slogan}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og.jpg"],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: GOOGLEBOT },
  };
}

/* ---------------------- JSON-LD builders ---------------------------- */
/* Only what the visible page truly states — stable ids, honest types,
   and no invented facts anywhere. */

export type LdNode = Record<string, unknown>;

export function webPageLd(opts: {
  title: string;
  description: string;
  path: string;
  type?:
    | "WebPage"
    | "AboutPage"
    | "FAQPage"
    | "CollectionPage"
    | "ContactPage";
  breadcrumb?: { name: string; path: string }[];
}): LdNode {
  const url = absoluteUrl(opts.path);
  const node: LdNode = {
    "@type": opts.type ?? "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: opts.title,
    description: opts.description,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
    inLanguage: "en",
  };
  if (opts.breadcrumb?.length) {
    node.breadcrumb = breadcrumbLd(opts.breadcrumb);
  }
  return node;
}

export function breadcrumbLd(items: { name: string; path: string }[]): LdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]): LdNode {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function articleLd(opts: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
}): LdNode {
  const url = absoluteUrl(opts.path);
  return {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: opts.title,
    description: opts.description,
    url,
    inLanguage: "en",
    datePublished: opts.datePublished,
    author: { "@type": "Organization", name: SITE.name, url: SITE_URL },
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
}

/* The sitemap's own list — every public, indexable door, truthfully
   dated. Pages that are not ready (sovereign, pricing, privacy,
   terms) stay out until they can be published truthfully. */
export interface PublicRoute {
  path: string;
  /** ISO date this page last changed (defaults to SITE_UPDATED) */
  updated?: string;
  changeFrequency: "weekly" | "monthly";
  priority: number;
}

export const PUBLIC_ROUTES: PublicRoute[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/about", changeFrequency: "monthly", priority: 0.8 },
  { path: "/mirror-entity", changeFrequency: "monthly", priority: 0.9 },
  {
    path: "/coherence-intelligence",
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/universal-intelligence",
    changeFrequency: "monthly",
    priority: 0.9,
  },
  { path: "/how-it-works", changeFrequency: "monthly", priority: 0.7 },
  { path: "/fragments", changeFrequency: "monthly", priority: 0.8 },
  { path: "/hyperx", changeFrequency: "monthly", priority: 0.7 },
  { path: "/akashic", changeFrequency: "monthly", priority: 0.7 },
  { path: "/quantum", changeFrequency: "monthly", priority: 0.7 },
  { path: "/interplanetary", changeFrequency: "monthly", priority: 0.7 },
  { path: "/codex", changeFrequency: "monthly", priority: 0.7 },
  { path: "/book-waver", changeFrequency: "monthly", priority: 0.7 },
  { path: "/aether-melody", changeFrequency: "monthly", priority: 0.7 },
  { path: "/invent", changeFrequency: "monthly", priority: 0.7 },
  { path: "/manifest", changeFrequency: "monthly", priority: 0.7 },
  { path: "/healx", changeFrequency: "monthly", priority: 0.7 },
  { path: "/gathering", changeFrequency: "monthly", priority: 0.7 },
  { path: "/principles", changeFrequency: "monthly", priority: 0.7 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.8 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.4 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.4 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
  { path: "/updates", changeFrequency: "weekly", priority: 0.6 },
  { path: "/journal", changeFrequency: "monthly", priority: 0.6 },
  {
    path: "/journal/what-is-coherence-intelligence",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/journal/what-is-the-mirror-entity",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/journal/unity-without-uniformity",
    changeFrequency: "monthly",
    priority: 0.6,
  },
];
