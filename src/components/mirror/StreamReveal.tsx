"use client";

import React, { useEffect, useRef } from "react";
import { MirrorChanneling, type ChannelingVariant } from "./MirrorChanneling";
import { stripConstellationFences } from "@/lib/vessel/constellation";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE REVEALING WORD — the shared face of every streaming lane.      */
/*                                                                     */
/*  The mirror no longer answers behind a curtain: the words arrive    */
/*  as they are written and this is the glass they land on. Each room  */
/*  wears its own authentic channeling light (the forge's sparks, the  */
/*  librarian's ink, the threshold's crystal ring), the prose flows    */
/*  with a soft breathing mark at its leading edge, and the reader     */
/*  follows the ink down a bounded window that never seizes the page.  */
/*  When the lane's closing word arrives the glass quiets: the breath  */
/*  mark lifts and the room's own body takes the words home.           */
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
  maxHeightClass = "max-h-[44vh]",
}: {
  text: string;
  variant: ChannelingVariant;
  label: string;
  query?: string;
  done?: boolean;
  stripCx?: boolean;
  parchment?: boolean;
  className?: string;
  maxHeightClass?: string;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);

  /* THE READER'S OWN HAND — the window follows the ink while the
     reader rests at its foot; one upward scroll and the hand lets go,
     the reader climbs at their own pace until they touch bottom again */
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const onScroll = () => {
      const near = node.scrollHeight - node.scrollTop - node.clientHeight;
      pinnedRef.current = near < 48;
    };
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => node.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (node && pinnedRef.current && !done) {
      node.scrollTop = node.scrollHeight;
    }
  }, [text, done]);

  const body = stripCx ? stripConstellationFences(text) : text;

  return (
    <div
      className={cn("mt-8", className)}
      aria-live="polite"
      aria-busy={!done}
      data-stream-reveal=""
      data-done={done || undefined}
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
          <div className="relative max-h-[136px] overflow-hidden [mask-image:linear-gradient(180deg,black_62%,transparent_100%)]">
            <p className="ink-hand ink-soft line-clamp-5 px-6 text-[16.5px] italic leading-[1.85]">
              {query}
            </p>
          </div>
        </div>
      )}

      <div className="flex justify-center">
        <MirrorChanneling label={label} variant={variant} compact />
      </div>

      <div
        ref={scrollRef}
        className={cn(
          "nice-scroll mx-auto mt-4 max-w-[680px] overflow-y-auto px-2",
          maxHeightClass
        )}
      >
        <p
          className={cn(
            "whitespace-pre-wrap text-[16px] leading-[1.85] text-foreground/90",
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
      </div>
    </div>
  );
}
