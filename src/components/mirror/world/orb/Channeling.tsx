"use client";

/* WAITING AND ARRIVING (founder, 2026-12-29) — the two moments of an answer in the hall:
   · Channeling — before the first word: the Mirror's own small scene instead of "…". The drawings are a separate piece, fetched when
     the page is idle; until it is there a quiet light breathes in its place, so an answer never waits for a drawing.
   · StreamText — while the words arrive: only the newest words are wrapped and unveiled, in the Mirror's own way (globals.css, .rv);
     every word is in the page the moment it comes. The older ones settle back into plain text, so a long answer stays light. */

import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { burstsAfter, wordsOf, type Arriving } from "@/lib/orb/stream-reveal";
import type { SceneKey } from "./ChannelingScene";

const load = () => import("./ChannelingScene");
const Scene = dynamic(load, { ssr: false, loading: () => <span className="cs-wait__light" /> });

/** fetch the drawings once the hall is quiet, before the first question */
export function useScenesReady() {
  useEffect(() => {
    const get = () => void load().catch(() => undefined);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(get, { timeout: 8000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(get, 4000);
    return () => window.clearTimeout(id);
  }, []);
}

export function Channeling({ scene, turn }: { scene: SceneKey; turn?: number }) {
  const t = useT();
  return (
    <div className="cs-wait" role="status" data-testid="channeling" data-scene={scene}>
      <span className="sr-only">{t("Channeling")}</span>
      <Scene scene={scene} turn={turn} />
    </div>
  );
}

export function StreamText({ text }: { text: string }) {
  const [seen, setSeen] = useState<Arriving>(() => burstsAfter(null, text));
  let now = seen;
  if (seen.text !== text) {
    now = burstsAfter(seen, text);
    setSeen(now);
  }
  const { bursts } = now;
  return (
    <p>
      {text.slice(0, bursts[0] ?? text.length)}
      {bursts.map((from, b) => (
        <span key={from}>
          {wordsOf(text.slice(from, bursts[b + 1] ?? text.length)).map((w, i) => (
            <span key={i} className="rv" style={{ "--i": Math.min(i, 9) } as CSSProperties}>
              {w}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
