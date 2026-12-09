"use client";

import React from "react";
import { MirrorChanneling, type ChannelingVariant } from "./MirrorChanneling";
import { stripConstellationFences } from "@/lib/vessel/constellation";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE REVEALING WORD — the shared face of every streaming lane.      */
/*                                                                     */
/*  THE STREAMING LAWS (the owner's word, December):                   */
/*  1. NO loading word ever stands over the answer. The moment the     */
/*     first content arrives, the central "the mirror is speaking"     */
/*     light leaves — only the ink itself keeps flowing.               */
/*  2. The words stream INTO THE CONVERSATION ITSELF: no nested        */
/*     scroll window, no mid-line clipping at a pane's edges, no       */
/*     layout shift. The room's own thread carries the growing reply;  */
/*     the thread's follow-hand keeps the ink in view and lets go the  */
/*     moment the reader climbs (see the channel's own view).          */
/*  3. A soft breathing mark rides the leading edge while the words    */
/*     are being written, and lifts when the lane's closing word lays  */
/*     the reply down whole.                                           */
/* ------------------------------------------------------------------ */

export function StreamReveal({
  text,
  variant,
  label,
  query,
  done = false,
  /** constellation fences are lifted while the words stream (the
      final word is swept by the server before it is ever kept) */
  stripCx = false,
  /** parchment voice — serif, slower, for the akashic desk */
  parchment = false,
  className,
}: {
  text: string;
  variant: ChannelingVariant;
  label: string;
  query?: string;
  done?: boolean;
  stripCx?: boolean;
  parchment?: boolean;
  className?: string;
}) {
  const body = stripCx ? stripConstellationFences(text) : text;
  const hasInk = body.trim().length > 0;

  return (
    <div
      className={cn("mt-8", className)}
      aria-live="polite"
      aria-busy={!done}
      data-stream-reveal=""
      data-done={done || undefined}
      data-testid="stream-reveal"
    >
      {query && (
        <div className="relative mx-auto mb-5 max-w-[620px]">
          <span
            className="pointer-events-none absolute -left-1 -top-5 select-none font-serif text-[45px] leading-none opacity-40"
            style={{ color: "var(--scope-a)" }}
            aria-hidden="true"
          >
            “
          </span>
          {/* the visitor's words stay with the telling — a soft horizon
              clamps a long question, the full words stay in the DOM */}
          <div className="relative max-h-[110px] overflow-hidden [mask-image:linear-gradient(180deg,black_62%,transparent_100%)]">
            <p className="ink-hand ink-soft line-clamp-4 px-6 text-[16.5px] italic leading-[1.85]">
              {query}
            </p>
          </div>
        </div>
      )}

      {/* THE FIRST BREATH'S OWN LIGHT — the channeling word stands only
          while the ink has not begun: the first streamed breath removes
          it (nothing ever rests over the answer's words). A tiny state
          chip stays beside the leading edge instead, so the three
          states — thinking, speaking, resting — remain told apart. */}
      {!hasInk && (
        <div className="flex justify-center">
          <MirrorChanneling label={label} variant={variant} compact />
        </div>
      )}

      <div className="mx-auto max-w-[680px] px-2">
        <p
          className={cn(
            "whitespace-pre-wrap break-words text-[16px] leading-[1.85] text-foreground/90",
            parchment
              ? "font-serif text-[15.5px] leading-[1.95]"
              : "ink-hand"
          )}
        >
          {body}
          {!done && (
            <span
              className="ml-1 inline-block size-[7px] animate-pulse rounded-full align-middle"
              style={{ background: "var(--scope-a)" }}
              aria-hidden="true"
            />
          )}
        </p>
        {!done && hasInk && (
          <p
            className="mono-label mt-3 flex items-center gap-2 text-[9.5px] uppercase tracking-[0.24em] text-muted-foreground/60"
            aria-hidden="true"
          >
            <span
              className="inline-block size-[5px] animate-pulse rounded-full"
              style={{ background: "var(--scope-a)" }}
            />
            {label}
          </p>
        )}
      </div>
    </div>
  );
}
