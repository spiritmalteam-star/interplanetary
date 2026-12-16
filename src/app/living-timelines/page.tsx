import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { timelinesMode } from "@/lib/server/timelines-flag";
import { TimelinesPreview } from "./TimelinesPreview";

/* /living-timelines — the reviewable preview of Akashic's Living Timelines (behind the LIVING_TIMELINES switch; never indexed) */
export const metadata: Metadata = {
  title: "Living Timelines — preview",
  robots: { index: false, follow: false },
};

async function gate() {
  await connection();
  if (timelinesMode() === "off") notFound();
}

export default async function Page() {
  await gate();
  return <TimelinesPreview />;
}
