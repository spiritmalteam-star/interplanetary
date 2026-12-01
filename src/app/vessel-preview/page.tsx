import type { Metadata } from "next";
import VesselPreview from "./VesselPreview";

export const metadata: Metadata = {
  title: "Interactive Vessel Preview — ReflectMe",
  description: "A hands-on preview of the shared Interactive Vessel.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/vessel-preview" },
};

export default function Page() {
  return <VesselPreview />;
}
