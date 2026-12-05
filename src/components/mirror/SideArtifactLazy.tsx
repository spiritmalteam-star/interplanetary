"use client";

/* ------------------------------------------------------------------ */
/*  THE ARTIFACT DOOR — the heavy renderer wakes only when a reply     */
/*  actually carries an artifact.                                      */
/*                                                                     */
/*  ChatArtifacts is ~400 KB of source (the book-weaving instrument,   */
/*  the reader, the letters, the manifesting ritual, the forge, the    */
/*  nexus reveals…). The chamber used to carry all of it from its      */
/*  first breath although most visits never meet an artifact. The two  */
/*  rooms that show one (the transmission view and the branch canopy)  */
/*  import THIS file instead: the renderer is requested the first time */
/*  a reply wears an artifact, and every later artifact finds it       */
/*  already here. While it arrives the artifact's own frame stands     */
/*  (same test id, same spacing), so nothing jumps.                    */
/*                                                                     */
/*  Nothing about the work moves: the weaving, the generation and the  */
/*  state live in the store and on the server, not in this wrapper.    */
/* ------------------------------------------------------------------ */

import { lazy, Suspense, type ComponentProps } from "react";
import type { SideArtifact as SideArtifactFull } from "./ChatArtifacts";

const Renderer = lazy(() =>
  import("./ChatArtifacts").then((m) => ({ default: m.SideArtifact }))
);

type Props = ComponentProps<typeof SideArtifactFull>;

export function SideArtifact(props: Props) {
  return (
    <Suspense
      fallback={
        <div
          className="mt-6 border-t hairline pt-5"
          data-testid={`chat-artifact-${props.kind}`}
          data-artifact-loading="true"
          aria-busy="true"
        >
          <div className="mb-4 h-[18px]" aria-hidden="true" />
          <div className="h-24 animate-pulse rounded-lg bg-[color-mix(in_srgb,var(--scope-a,#888)_8%,transparent)]" aria-hidden="true" />
        </div>
      }
    >
      <Renderer {...props} />
    </Suspense>
  );
}
