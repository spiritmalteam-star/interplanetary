"use client";

import { useT } from "@/lib/i18n";
import type { BookLedger } from "@/lib/book-ledger";

/* THE CONTINUITY — what the loom is holding for this book: its people,
   its open promises, its timeline, canon, objects, motifs and chapters,
   exactly as the book's own ledger records them. Read-only: nothing here
   is invented for display, and an empty ledger says so. */

const SECTIONS: { key: keyof BookLedger; label: string }[] = [
  { key: "characters", label: "People" },
  { key: "promises", label: "Still open" },
  { key: "timeline", label: "Timeline" },
  { key: "canon", label: "Canon" },
  { key: "objects", label: "Objects" },
  { key: "motifs", label: "Motifs" },
];

export default function BookContinuity({ ledger }: { ledger: BookLedger | null }) {
  const t = useT();
  const lists = SECTIONS.map((s) => ({ ...s, items: ((ledger?.[s.key] as string[] | undefined) ?? []).filter(Boolean) })).filter((s) => s.items.length);
  const chapters = ledger?.chapters ?? [];
  const brief = ledger?.brief;
  const empty = !lists.length && !chapters.length && !brief?.premise;
  return (
    <div className="nice-scroll max-h-[58dvh] space-y-5 overflow-y-auto px-5 pb-6 sm:px-6" data-testid="dream-continuity">
      {empty && (
        <p className="text-[13.5px] text-muted-foreground">
          {t("The loom is not holding any notes for this book yet. They gather as the pages are woven.")}
        </p>
      )}
      {brief?.premise && (
        <div>
          <p className="mono-label mb-1.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t("Premise")}</p>
          <p className="font-[family-name(var(--font-literata))] text-[14px] leading-relaxed text-foreground/90">{brief.premise}</p>
        </div>
      )}
      {lists.map((s) => (
        <div key={s.key}>
          <p className="mono-label mb-1.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t(s.label)}</p>
          <ul className="space-y-1.5">
            {s.items.map((it, i) => (
              <li key={`${s.key}-${i}`} className="text-[13.5px] leading-snug text-foreground/90">
                {it}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {chapters.length > 0 && (
        <div>
          <p className="mono-label mb-1.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t("Chapters")}</p>
          <ul className="space-y-2">
            {chapters.map((c, i) => (
              <li key={`ch-${i}`} className="text-[13.5px] leading-snug">
                <span className="text-foreground/90">{c.title}</span>
                {c.summary && <span className="block text-muted-foreground">{c.summary}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
