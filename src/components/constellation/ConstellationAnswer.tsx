"use client";

/* ------------------------------------------------------------------ */
/*  THE ANSWER'S OWN READING — the words, paragraph by paragraph,       */
/*  with the constellation's passages marked.                          */
/*                                                                     */
/*  (Mirror Constellation §1): the connecting lines emerge from        */
/*  RELEVANT PORTIONS of the response. This component renders the      */
/*  same words the room always showed — the flow law, the same type —  */
/*  cut into its paragraphs so a passage can be found and luminously   */
/*  marked where an expression anchors to it. With no constellation    */
/*  present (or no anchors) it renders exactly the old element.        */
/* ------------------------------------------------------------------ */

import { createContext, useContext, useMemo } from "react";
import { flowAnswerText } from "@/lib/text-flow";
import { matchAnchor } from "@/lib/vessel/constellation";

export interface ConstellationAnchorRef {
  id: string;
  quote: string;
}

/** The manager publishes its anchors here; the answer marks its
    passages. A plain answer outside a constellation renders unchanged. */
export const ConstellationAnchorsContext = createContext<ConstellationAnchorRef[] | null>(null);

export function ConstellationAnswer({
  text,
  className,
  paraClassName = "sv-answer",
  testId,
}: {
  text: string;
  /** the classes the room's own answer element carries — preserved exactly */
  className?: string;
  /** the class each paragraph wears in the multi-paragraph reading */
  paraClassName?: string;
  testId?: string;
}) {
  const anchors = useContext(ConstellationAnchorsContext);
  const paragraphs = useMemo(() => {
    const flowed = flowAnswerText(text);
    const parts = flowed
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    return parts.length ? parts : flowed.trim() ? [flowed.trim()] : [];
  }, [text]);
  /* which paragraphs carry which workspace's passage */
  const marks = useMemo(() => {
    if (!anchors || !anchors.length || paragraphs.length <= 1) return null;
    const map = new Map<number, string[]>();
    for (const a of anchors) {
      if (!a.quote) continue;
      const i = matchAnchor(paragraphs, a.quote);
      if (i >= 0) {
        const arr = map.get(i) ?? [];
        arr.push(a.id);
        map.set(i, arr);
      }
    }
    return map.size ? map : null;
  }, [anchors, paragraphs]);

  if (paragraphs.length <= 1) {
    return (
      <p className={className} data-testid={testId}>
        {text}
      </p>
    );
  }
  /* the reading's own classes carry to the wrapper; each paragraph
     wears the same sv-answer the single element wore */
  const wrapClass = className
    ? className.replace(/\bsv-answer\b/g, "").replace(/\s{2,}/g, " ").trim()
    : "";
  return (
    <div className={wrapClass} data-testid={testId}>
      {paragraphs.map((p, i) => {
        const ids = marks?.get(i);
        return (
          <p
            key={i}
            {...(ids?.length
              ? { "data-const-anchor": ids.join(" ") }
              : { "data-const-para": "" })}
            className={`${paraClassName} whitespace-pre-wrap break-words ${ids?.length ? "const-para-anchored" : ""}`}
          >
            {p}
          </p>
        );
      })}
    </div>
  );
}
