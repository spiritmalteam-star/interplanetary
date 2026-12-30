"use client";

/* THE HOUSE'S NOTICE (founder, 2026-12-26) — one quiet line under the header when the MIRROR itself is resting, so a visitor
   who writes and waits knows why. It leaves by itself when the house is open again; a visitor may close it (it returns only if
   the reason changes).
   ONLY A LASTING REST IS ANNOUNCED (founder, 2026-12-30): one crowded question used to tell every visitor for 90 seconds that the
   Mirror rests, though it answered the next one. A crowded moment is said only to the visitor who met it, in the chat.
   NOT A LIST OF WHAT CANNOT BE MADE (founder, 2026-12-29): no one is told in advance that songs, pictures or books are closed —
   whoever actually reaches for one is answered there, in that moment, by the maker's own words. */

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { MIRROR_SPENT, useHouse } from "@/lib/house-store";

export function HouseNotice() {
  const t = useT();
  const mirror = useHouse((s) => s.mirror);
  const [closed, setClosed] = useState("");
  useEffect(() => {
    void useHouse.getState().load();
    const id = window.setInterval(() => {
      if (!document.hidden) void useHouse.getState().load();
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);
  const words = mirror === "spent" ? MIRROR_SPENT : "";
  if (!words || closed === words) return null;
  return (
    <div className="house-note" role="status" data-testid="house-notice" data-kind="mirror">
      <span>{t(words)}</span>
      <button type="button" onClick={() => setClosed(words)} aria-label={t("Close")}>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
