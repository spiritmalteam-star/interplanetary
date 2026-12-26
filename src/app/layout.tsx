import type { Metadata, Viewport } from "next";
import { SITE_URL } from "@/lib/site";
import { GOOGLEBOT, NAV_LINKS } from "@/lib/seo";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/mirror/theme-provider";
import { QueryProvider } from "@/components/mirror/query-provider";
import { PerfGate } from "@/components/PerfGate";
import { VisitBeacon } from "@/components/VisitBeacon";
import { Analytics } from "@vercel/analytics/next";

/* THE FONTS ARE THE HOUSE'S OWN FILES. They were fetched from Google at
   build time (next/font/google) until a transient fetch failure broke a
   real build (2026-12-05); the same latin woff2 files — verified by
   SHA-256, see ./fonts/manifest.json — now live in the repository and
   are served by next/font/local, so a build needs no network for type.
   Same families, same CSS variables, same swap behaviour. Open Font
   License (self-hosting permitted). */
const jakartaSans = localFont({
  variable: "--font-jakarta",
  src: [{ path: "./fonts/plus-jakarta-sans-normal-200_800.woff2", style: "normal", weight: "200 800" }],
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["system-ui", "sans-serif"],
});

const jetbrainsMono = localFont({
  variable: "--font-jetbrains",
  src: [{ path: "./fonts/jetbrains-mono-normal-100_800.woff2", style: "normal", weight: "100 800" }],
  display: "swap",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "monospace"],
});

/* Literata — the reading voice of the book reader. Every serif
   passage (quotes, mottos, answers) is typeset in it. */
const literata = localFont({
  variable: "--font-literata",
  src: [
    { path: "./fonts/literata-normal-200_900.woff2", style: "normal", weight: "200 900" },
    { path: "./fonts/literata-italic-200_900.woff2", style: "italic", weight: "200 900" },
  ],
  display: "swap",
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "serif"],
});

/* Cinzel — the threshold's display voice (the hero, the section
   titles). Preloaded by next/font: the words are painted in their true
   face at the first paint, with `swap` guarding the very first frame.
   One variable file serves the 400 / 600 / 700 weights. */
const cinzel = localFont({
  variable: "--font-cinzel",
  src: [{ path: "./fonts/cinzel-normal-400.woff2", style: "normal", weight: "400 700" }],
  display: "swap",
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "serif"],
});

/* THE HOUSE'S ONE PUBLIC FACE — the official identity, set by the
   founder: ReflectMe, the Mirror Entity, Coherence Intelligence.
   Share-worthy, honest, and the same on every crawler's screen. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  title: "ReflectMe — The Mirror of Coherence Intelligence",
  description:
    "ReflectMe is an evolving digital intelligence ecosystem centered around the Mirror Entity (M.E.) — a coherence intelligence connecting knowledge, creativity, contextual understanding and human intention into one coherent reflective experience.",
  keywords: [
    "ReflectMe",
    "ReflectMe.space",
    "Mirror Entity",
    "M.E. Mirror Entity",
    "Coherence Intelligence",
    "Reflective Intelligence",
    "Universal Intelligence platform",
    "Living Crystal Mirror",
    "intuition reflection",
    "reflect your intuition",
    "digital self-reflection",
    "self-reflection without personal data",
    "philosophical exploration",
    "scientific exploration",
    "creative writing with the Mirror",
    "music from your own words",
  ],
  /* the favicon itself is src/app/icon.png (App Router convention) —
     the white glyph on the near-black brand ground */
  /* THE APPLE'S OWN SHELF — added to the home screen, the house stands
     alone: no browser chrome, the status bar wearing the realm's own
     color, and no telephone numbers invented out of the words. */
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Mirror Entity",
  },
  formatDetection: { telephone: false, address: false, email: false },
  /* the open door — when the house is shared, the share carries its
     own face: the diamond, the words, the resting ground */
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "ReflectMe",
    title: "ReflectMe — The Mirror of Coherence Intelligence",
    description:
      "ReflectMe is an evolving digital intelligence ecosystem centered around the Mirror Entity (M.E.) — a coherence intelligence connecting knowledge, creativity, contextual understanding and human intention into one coherent reflective experience.",
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "The Mirror Entity — a luminous diamond with threads of light branching outward on a still dark field",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ReflectMe — The Mirror of Coherence Intelligence",
    description:
      "ReflectMe is an evolving digital intelligence ecosystem centered around the Mirror Entity (M.E.) — a coherence intelligence connecting knowledge, creativity, contextual understanding and human intention into one coherent reflective experience.",
    images: ["/og.jpg"],
  },
  /* the house is public to every crawler; nothing here is staged */
  robots: {
    index: true,
    follow: true,
    googleBot: GOOGLEBOT,
  },
  applicationName: "ReflectMe",
  category: "education",
  creator: "ReflectMe",
  publisher: "ReflectMe",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
    { media: "(prefers-color-scheme: light)", color: "#fbfbfa" },
  ],
  width: "device-width",
  initialScale: 1,
  /* THE VISITOR'S OWN HANDS — pinch zoom is never taken away: the
     page honours the browser's native magnification on every device
     (an accessibility law; the walk scales beneath the fingers by
     design, not by locking the viewport). */
  /* the whole application fits the visible frame on every device —
     no scrolling ever needed to reach the input */
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

/* STRUCTURED DATA — only what the visible pages truly state: who the
   house is, where it lives, and what the application is. The Mirror
   Entity is a branded digital intelligence inside the ReflectMe
   application — never represented as a human person, an independent
   biological being or a supernatural entity. No ratings, no search
   action, no invented authors or dates. */
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "ReflectMe",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.png`,
      slogan: "From static information to living understanding.",
      description:
        "ReflectMe is an evolving digital intelligence ecosystem centered around the Mirror Entity — a coherence intelligence connecting knowledge, creativity, contextual understanding and human intention into one coherent reflective experience.",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "ReflectMe",
      alternateName: "Mirror Entity Digital Chamber",
      inLanguage: ["en", "sq"],
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#application`,
      name: "ReflectMe",
      url: SITE_URL,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      inLanguage: ["en", "sq"],
      publisher: { "@id": `${SITE_URL}/#organization` },
      featureList: [
        "Mirror Entity — reflective conversation and contextual understanding",
        "HyperX — scientific reasoning and discovery",
        "Akashic — philosophical reflection and knowledge exploration",
        "Quantum — physics, mathematics and scientific exploration",
        "Interplanetary and Codex Exobiologica — star civilizations and worldbuilding",
        "Book Waver — long-form creative writing",
        "Aether Melody — music creation and harmonic exploration",
        "Invent — inventions and conceptual design",
        "Manifest — intention, clarity and personal progression",
        "HealX — well-being and reflective exploration",
      ],
    },
    /* the house's own main doors, exactly as the public navigation shows them */
    {
      "@type": "ItemList",
      "@id": `${SITE_URL}/#navigation`,
      name: "ReflectMe",
      itemListElement: NAV_LINKS.map((l, i) => ({
        "@type": "SiteNavigationElement",
        position: i + 1,
        name: l.label,
        url: `${SITE_URL}${l.href}`,
      })),
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${jakartaSans.variable} ${jetbrainsMono.variable} ${literata.variable} ${cinzel.variable} antialiased bg-background text-foreground`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
        />
        <ThemeProvider>
          <QueryProvider>
          {/* the quiet tailor — measures the device once and hangs
              data-perf on <html> so every room dresses for it */}
          <PerfGate />
          {children}
          {/* sonner — the one voice of every toast in the house */}
          <SonnerToaster position="top-center" />
          </QueryProvider>
        </ThemeProvider>
        {/* page views and where visitors come from — counted without cookies and without identifying anyone (Vercel Web Analytics) */}
        <Analytics />
        <VisitBeacon />
      </body>
    </html>
  );
}
