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

import { Component, lazy, Suspense, useState, type ComponentProps, type ReactNode } from "react";
import { useT } from "@/lib/i18n";
import type { SideArtifact as SideArtifactFull } from "./ChatArtifacts";

/* One shared renderer for the whole thread: every artifact asks the same lazy component, so the chunk is requested once. If that request
   fails (a rejected lazy stays rejected), the next asker — a retry, or an artifact that mounts later — gets a fresh one. */
let lastRequestFailed = false;
const load = () =>
  import("./ChatArtifacts").then(
    (m) => ({ default: m.SideArtifact }),
    (err) => {
      lastRequestFailed = true;
      throw err;
    }
  );
let shared = lazy(load);
function renderer() {
  if (lastRequestFailed) {
    lastRequestFailed = false;
    shared = lazy(load);
  }
  return shared;
}

type Props = ComponentProps<typeof SideArtifactFull>;

/* A chunk that cannot arrive (the visitor went offline, a deploy replaced the file) must never take the chat down with it:
   the artifact's own frame stays, says so quietly, and offers to try again (a fresh request, not a remount of the chat). */
class ArtifactBoundary extends Component<{ onRetry: () => void; children: ReactNode; kind: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <ArtifactFailed kind={this.props.kind} onRetry={() => { this.setState({ failed: false }); this.props.onRetry(); }} />;
  }
}

function ArtifactFailed({ kind, onRetry }: { kind: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div className="mt-6 border-t hairline pt-5" data-testid={`chat-artifact-${kind}`} data-artifact-failed="true" role="status">
      <p className="text-[13px] text-muted-foreground">{t("This part of the Mirror could not be brought in just now.")}</p>
      <button type="button" onClick={onRetry} className="focus-glow mt-2 rounded-full border hairline px-3 py-1 text-[12px] text-foreground/85 hover:bg-foreground/5">
        {t("Try again")}
      </button>
    </div>
  );
}

export function SideArtifact(props: Props) {
  /* a retry (or a fresh mount after a failure) asks again; a rejected lazy would answer with the same rejection */
  const [Renderer, setRenderer] = useState(() => renderer());
  return (
    <ArtifactBoundary kind={props.kind} onRetry={() => setRenderer(() => renderer())}>
      <ArtifactSuspense kind={props.kind}>
        <Renderer {...props} />
      </ArtifactSuspense>
    </ArtifactBoundary>
  );
}

function ArtifactSuspense({ kind, children }: { kind: string; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          className="mt-6 border-t hairline pt-5"
          data-testid={`chat-artifact-${kind}`}
          data-artifact-loading="true"
          aria-busy="true"
        >
          <div className="mb-4 h-[18px]" aria-hidden="true" />
          <div className="h-24 animate-pulse rounded-lg bg-[color-mix(in_srgb,var(--scope-a,#888)_8%,transparent)]" aria-hidden="true" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
