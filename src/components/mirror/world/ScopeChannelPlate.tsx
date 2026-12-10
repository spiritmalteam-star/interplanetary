"use client";

/* A SCOPE CHANNEL IN THE CRYSTAL — the existing channel engine (the store's session, askMirror, the exchange renderer with its listen / copy /
   publish / visual / retry hands, the composer with attachments and the apothecary) shown in the crystal's reading plate. The tree is no
   longer the default: it opens only when the visitor asks for it. */

import { useLayoutEffect, useMemo, useRef } from "react";
import { useMirror } from "@/lib/mirror-store";
import type { Mode } from "@/lib/mirror-types";
import { TransmissionView } from "../TransmissionView";
import { QueryComposer } from "../QueryComposer";
import { CrystalEmpty, ReturnToLatest } from "./CrystalEmpty";

export default function ScopeChannelPlate({ mode, worldId }: { mode: Mode; worldId: string }) {
  const session = useMirror((s) => s.sessions[mode]);
  const askMirror = useMirror((s) => s.askMirror);
  const scrollRef = useRef<HTMLDivElement>(null);
  /* the channel is this scope's own: standing in the world makes it the active one (set before the first paint so no other scope's thread flashes) */
  useLayoutEffect(() => {
    useMirror.getState().setMode(mode);
  }, [mode]);
  const loading = session.status === "loading";
  const empty = session.messages.length === 0 && session.status === "idle" && !session.error;
  return (
    <div className="cc-chat relative flex min-h-0 flex-1 flex-col overflow-hidden" data-testid="cc-scope-chat">
      <div ref={scrollRef} className="cc-thread nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-5 pt-2 sm:px-5">
        {empty ? <CrystalEmpty worldId={worldId} disabled={loading} onAsk={(q) => void askMirror(q, undefined, mode)} /> : <TransmissionView />}
      </div>
      <ReturnToLatest scrollRef={scrollRef} />
      <QueryComposer noCanopy />
    </div>
  );
}
