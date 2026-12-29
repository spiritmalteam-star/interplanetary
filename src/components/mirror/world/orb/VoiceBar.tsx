"use client";

/* THE VOICE AT THE TOP (founder, 2026-12-29: "a button to pause it or play at the top of the screen") — while the Book is told or the Mirror's
   voice line is open, two small buttons stand at the top: pause or play, and the end. Who speaks is said to screen readers and on a
   longer touch; only a trouble is written out (founder, 2026-12-30: smaller, out of the way). The same two buttons stand on the lock
   screen (orb/now-playing). */

import { Loader2, Pause, Play, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { voiceMeta } from "@/lib/i18n/core";
import { useBookNarrator } from "@/lib/orb/book-narrator";

export function VoiceBar({ line }: { line: { name: string; paused: boolean; setPause: (on: boolean) => void; end: () => void } | null }) {
  const t = useT();
  const status = useBookNarrator((s) => s.status);
  const teller = useBookNarrator((s) => s.prefs.voice);
  if (!line && status === "idle") return null;
  const n = useBookNarrator.getState();
  const paused = line ? line.paused : status === "paused" || status === "error";
  const name = line ? line.name : t(voiceMeta(teller).name);
  const say = line
    ? paused ? t("Paused") : t("The voice line is open")
    : status === "error" ? t("The voice is resting. Press play to try again.") : paused ? t("Paused") : status === "loading" ? t("The narrator is preparing…") : t("Telling the story");
  return (
    <div className="vb" role="group" aria-label={t("Voice")} title={`${name} · ${say}`} data-testid="voice-bar" data-paused={paused || undefined}>
      <button type="button" className="vb-btn vb-main" onClick={() => (line ? line.setPause(!paused) : n.toggle())} aria-label={paused ? t("Play") : t("Pause")} data-testid="voice-bar-toggle">
        {!line && status === "loading" ? <Loader2 className="vb-spin" aria-hidden="true" /> : paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      </button>
      <span className={!line && status === "error" ? "vb-words" : "sr-only"}>
        <strong>{name}</strong>
        <span role="status">{say}</span>
      </span>
      <button type="button" className="vb-btn" onClick={() => (line ? line.end() : n.stop())} aria-label={line ? t("Veil the line") : t("Stop the narrator")} data-testid="voice-bar-end">
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
