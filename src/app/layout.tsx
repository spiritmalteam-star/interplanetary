import type { Metadata, Viewport } from "next";
import { SITE_URL } from "@/lib/site";
import {
  Cinzel,
  JetBrains_Mono,
  Literata,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/mirror/theme-provider";
import { QueryProvider } from "@/components/mirror/query-provider";
import { PerfGate } from "@/components/PerfGate";

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

/* Literata — the reading voice of the book reader. Every serif
   passage (quotes, mottos, answers) is typeset in it. */
const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

/* Cinzel — the threshold's display voice (the hero, the section
   titles). Self-hosted and preloaded by next/font: the words are
   painted in their true face at the first paint, with `swap`
   guarding the very first frame. (The render-blocking @fontsource
   stylesheet and the never-worn Patrick Hand are gone — no font
   ships that nothing wears.) */
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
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
    "AI for self-awareness",
    "digital self-reflection",
    "philosophical exploration",
    "scientific exploration assistant",
    "AI creative writing workspace",
    "human AI cooperation",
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
  },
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
        "Interplanetary and Codex Exobiologica — speculative worldbuilding",
        "Book Waver — long-form creative writing",
        "Aether Melody — music creation and harmonic exploration",
        "Invent — inventions and conceptual design",
        "Manifest — intention, clarity and personal progression",
        "HealX — well-being and reflective exploration",
        "Gathering — collective intelligence and creative cooperation",
      ],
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
      </body>
    </html>
  );
}
