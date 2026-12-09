"use client";

import { useRef } from "react";
import { artForScope, artSlotFor, stableSuggestionId } from "@/lib/mirror/crystal";
import { useCrystalView } from "@/lib/mirror/crystal-prefs";
import { useT } from "@/lib/i18n";

/* THE SUGGESTIONS AS FRAGMENTS — the same ranked questions the strip
   already chose, drawn as crystal tiles. The question is LIVE TEXT
   (translated, selectable, readable by a screen reader), never part of
   a picture; the art is a themed fallback and is never presented as a
   unique illustration of that question. Position follows current rank
   in a plain CSS grid (2 / 3 / 4 columns); the picture follows the
   question's stable id, so it never swaps when the rank shifts. */

export default function CrystalSuggestions({
  scope,
  items,
  onPick,
  disabled,
}: {
  scope: string;
  items: string[];
  onPick: (q: string) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const view = useCrystalView(scope);
  const art = artForScope(scope);
  const root = useRef<HTMLDivElement>(null);
  const crystal = view === "crystal";
  return (
    <div
      ref={root}
      data-testid="crystal-suggestions"
      data-crystal={crystal ? "on" : "off"}
      role="group"
      aria-label={t("Suggested questions")}
      className="crystal-grid"
    >
      {items.slice(0, 14).map((q) => {
        const id = stableSuggestionId(scope, q);
        return (
          <button
            key={id}
            type="button"
            data-testid="crystal-suggestion"
            data-suggestion-id={id}
            disabled={disabled}
            onClick={() => onPick(q)}
            className="crystal-fragment text-left"
          >
            {crystal && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={artSlotFor(id, art)} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} />
            )}
            <span className="crystal-label font-serif text-[13px] italic">{t(q)}</span>
          </button>
        );
      })}
    </div>
  );
}
