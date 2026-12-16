"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";

const LivingTimeline = dynamic(() => import("@/components/mirror/timelines/LivingTimeline").then((m) => m.LivingTimeline), { ssr: false });

type Key = keyof typeof SAMPLE_SCENES;
const ORDER: { key: Key; label: string }[] = [
  { key: "harbor", label: "The Lost Harbor" },
  { key: "sanctuary", label: "Sanctuary of Echoes" },
  { key: "futures", label: "City of Possible Futures" },
];

/* the founder's walk before anything reaches the live site: the kit's three sample memories, opened directly */
export function TimelinesPreview() {
  const [open, setOpen] = useState<Key | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void fetch("/api/timelines/flag", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { enabled?: boolean }) => {
        if (!alive) return;
        setAllowed(!!d.enabled);
        const q = new URLSearchParams(window.location.search).get("enter");
        if (d.enabled && q && q in SAMPLE_SCENES) setOpen(q as Key);
      })
      .catch(() => alive && setAllowed(false));
    return () => { alive = false; };
  }, []);
  return (
    <main className="lt-preview">
      <h1>Living Memory</h1>
      <p>Akashic memories you can walk through — composed as data, raised in your browser. These three are the kit&apos;s samples.</p>
      {allowed === false ? (
        <p>Living Memory is not open for this account.</p>
      ) : (
        <div className="lt-row">
          {ORDER.map((o) => (
            <button key={o.key} type="button" className="lt-btn" onClick={() => setOpen(o.key)} disabled={allowed === null} data-testid={`lt-enter-${o.key}`}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      {open && allowed !== false && <LivingTimeline key={open} scene={SAMPLE_SCENES[open]} onClose={() => setOpen(null)} />}
    </main>
  );
}
