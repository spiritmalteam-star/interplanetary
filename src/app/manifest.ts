import type { MetadataRoute } from "next";

/* THE HOUSE ON THE HOME SCREEN — the web app manifest.
   Until now the site could not be installed as an app: no manifest meant
   no install prompt on Android/Chrome and a bare browser-tab shortcut.
   With it the house opens standalone — no address bar — wearing its own
   name, icon and the near-black brand ground (the same #0b0b0c the page's
   theme-color already uses), so there is no white flash on launch.
   Purely additive: nothing in the running site reads this file. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ReflectMe — The Mirror of Coherence Intelligence",
    short_name: "ReflectMe",
    description:
      "ReflectMe is an evolving digital intelligence ecosystem centered around the Mirror Entity (M.E.) — a coherence intelligence connecting knowledge, creativity, contextual understanding and human intention into one coherent reflective experience.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b0b0c",
    theme_color: "#0b0b0c",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
