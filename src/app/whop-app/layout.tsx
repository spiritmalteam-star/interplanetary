import type { Metadata, Viewport } from "next";
import "./whop-app.css";

/* THE WHOP APP'S FRAME — ReflectMe as it opens inside Whop (experience, dashboard and discover views). Never indexed. */
export const metadata: Metadata = { title: "ReflectMe — The Mirror of Coherence Intelligence", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#07060f" };

export default function WhopAppLayout({ children }: { children: React.ReactNode }) {
  return <div className="wa-root">{children}</div>;
}
