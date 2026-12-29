"use client";

/* THE HOUSE'S NOTICE (founder, 2026-12-26) — one quiet line under the header when the Mirror is resting or something can't be
   created right now. It leaves by itself when the house is open again; a visitor may close it (it returns only if the reason changes). */

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { MAKERS_REST_SONGS_OPEN, MAKERS_RESTING, MIRROR_BUSY, MIRROR_SPENT, useHouse } from "@/lib/house-store";

export function HouseNotice() {
  const t = useT();
  const mirror = useHouse((s) => s.mirror);
  const makers = useHouse((s) => s.makers);
  const songs = useHouse((s) => s.songs);
  const [closed, setClosed] = useState("");
  useEffect(() => {
    void useHouse.getState().load();
    const id = window.setInterval(() => {
      if (!document.hidden) void useHouse.getState().load();
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);
  const words = mirror === "busy" ? MIRROR_BUSY : mirror === "spent" ? MIRROR_SPENT : makers === "resting" ? (songs === "open" ? MAKERS_REST_SONGS_OPEN : MAKERS_RESTING) : "";
  if (!words || closed === words) return null;
  return (
    <div className="house-note" role="status" data-testid="house-notice" data-kind={mirror !== "open" ? "mirror" : "makers"}>
      <span>{t(words)}</span>
      <button type="button" onClick={() => setClosed(words)} aria-label={t("Close")}>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
