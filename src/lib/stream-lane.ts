/* ================================================================== */
/*  THE LISTENING HAND — the client's own ear for the streaming lanes. */
/*                                                                     */
/*  Every revealing door of the house now speaks while it writes: the  */
/*  mirror's transmissions, the akashic parchment, the manifesting     */
/*  blueprint, the forge's conception, the loom's pages. This little   */
/*  ear carries the wire's own manners: an SSE response is known by    */
/*  its content type, its events are read as one breath each, and the  */
/*  painting of the words onto the glass is throttled (~120 ms) so a   */
/*  hidden tab pays nothing and a watching eye sees one flowing ink.   */
/*  Nothing here judges the payload — the door's own `done` event is   */
/*  passed through whole, exactly as the one-breath body always was.   */
/* ================================================================== */

export type LaneEvent = {
  /** a plain text delta (the transmission lane) */
  t?: string;
  /** a named field's delta (the field trackers) */
  f?: string;
  /** completed short fields, named once each */
  meta?: Record<string, string>;
  /** a completed array of strings */
  list?: { field: string; items: string[] };
  /** a paragraph's delta from the loom: b = block (page), i = index */
  p?: { b: number; i: number };
  /** a new brush has begun — the reveal forgets what it painted */
  reset?: boolean;
  /** the lane's closing word — the full payload the one-breath body
      always carried, riding one event instead of the body */
  done?: Record<string, unknown> | null;
  /** the inner status the one-breath body would have carried */
  status?: number;
  error?: string;
  code?: string;
  retryable?: boolean;
};

export function laneIsSse(res: Response): boolean {
  return (res.headers.get("content-type") ?? "").includes("text/event-stream");
}

/** Read one SSE lane to its end. `onEvent` hears every parsed event;
    the returned `done` is the lane's closing payload (null when the
    lane ended in an error or carried none). */
export async function consumeLane(
  res: Response,
  onEvent: (event: LaneEvent) => void
): Promise<{ done: Record<string, unknown> | null; status: number; error: string | null }> {
  let done: Record<string, unknown> | null = null;
  let status = res.status;
  let error: string | null = null;
  if (!res.body) return { done, status, error };
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      const { done: finished, value } = await reader.read();
      if (finished) break;
      buf += decoder.decode(value, { stream: true });
      const events = buf.split("\n\n");
      buf = events.pop() ?? "";
      for (const event of events) {
        const line = event.trim();
        if (!line.startsWith("data:")) continue;
        try {
          const j = JSON.parse(line.slice(5).trim()) as LaneEvent;
          onEvent(j);
          if (j.done && typeof j.done === "object") {
            done = j.done;
            if (typeof j.status === "number") status = j.status;
          }
          if (j.error) error = j.error;
        } catch {
          /* a half-read event — the next breath completes it */
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* the reader already let go */
    }
  }
  return { done, status, error };
}

/** THE QUIET GLASS — the reveal paints at most every ~120 ms: every
    arriving breath lands in a buffer, the words reach the eye in one
    smooth flow, and a hidden tab receives nothing at all until the
    eye returns (then everything it held, at once). */
/** while the voice line is open the words are still needed with the screen off: they are being read aloud */
let listenedTo = false;
export const paintWhileHidden = (on: boolean): void => void (listenedTo = on);

export function createPaintBuffer(
  paint: () => void,
  intervalMs = 120
): { push(): void; flush(): void; stop(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastPaintAt = 0;
  const hidden = () =>
    !listenedTo && typeof document !== "undefined" && document.visibilityState === "hidden";
  const flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    lastPaintAt = Date.now();
    paint();
  };
  const onVisible = () => {
    const handler = () => {
      if (!hidden()) flush();
    };
    document.addEventListener("visibilitychange", handler, { once: true });
  };
  return {
    push() {
      if (hidden()) {
        onVisible();
        return;
      }
      const wait = Math.max(0, intervalMs - (Date.now() - lastPaintAt));
      if (wait === 0) {
        flush();
        return;
      }
      if (timer === null) {
        timer = setTimeout(() => {
          timer = null;
          if (hidden()) {
            onVisible();
            return;
          }
          flush();
        }, wait);
      }
    },
    flush,
    stop() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}
