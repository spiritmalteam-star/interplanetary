import { NextResponse } from "next/server";

/* ================================================================== */
/*  THE STREAMING LANES — the shared plumbing of the revealing doors.  */
/*                                                                     */
/*  The hyperx channel streamed first; the law held everywhere else    */
/*  too: a waiting visitor deserves the words WHILE they are written.  */
/*  Every structured door that streams wears the same wire: upstream   */
/*  provider SSE in, its content deltas accumulated as the raw JSON,   */
/*  a tracker lifting the living prose out breath by breath, and the   */
/*  lane's own closing `done` event carrying exactly the payload the   */
/*  one-breath body always returned — so an older client that cannot   */
/*  stream is served by the same route with not one changed value.     */
/* ================================================================== */

export const SSE_HEADERS: Record<string, string> = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

export function sseResponse(stream: ReadableStream<Uint8Array>): NextResponse {
  return new NextResponse(stream, { status: 200, headers: SSE_HEADERS });
}

type ChatCompletion = {
  choices: { message?: { content?: string | null } }[];
};

/** Drain one upstream provider stream: every content delta lands in
    the raw accumulator, `onRaw` hears the whole accumulated raw after
    each breath, and the complete raw text is returned at the end. */
export async function drainUpstreamSse(
  body: ReadableStream<Uint8Array>,
  onRaw: (raw: string) => void
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const j = JSON.parse(payload) as {
          choices?: { delta?: { content?: string } }[];
        };
        const delta = j.choices?.[0]?.delta?.content ?? "";
        if (delta) {
          raw += delta;
          onRaw(raw);
        }
      } catch {
        /* a half-read line — the next breath completes it */
      }
    }
  }
  return raw;
}

/** One streamed structured completion. The lane paints the tracker's
    events as they arrive, hands the finished raw to `finalize`, and
    closes with the `done` payload (or an honest error). The caller's
    own parse, retry and shaping laws all live inside finalize — the
    lane only carries the words. */
export function jsonSseLane(args: {
  upstreamBody: ReadableStream<Uint8Array>;
  tracker: { update(raw: string): unknown[] };
  finalize: (raw: string) => Promise<Record<string, unknown>>;
  logTag: string;
}): NextResponse {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        } catch {
          /* the reader closed the door mid-stream */
        }
      };
      try {
        let raw = await drainUpstreamSse(args.upstreamBody, (accumulated) => {
          for (const event of args.tracker.update(accumulated)) send(event);
        });
        raw = raw.trim();
        const result = await args.finalize(raw);
        if (result && Object.keys(result).length > 0) {
          send(result);
        } else {
          send({ error: "The moment went quiet — rest a breath, then ask again.", retryable: true });
        }
      } catch (err) {
        console.error(`[${args.logTag}] stream lane failed:`, err);
        send({
          error: "The moment went quiet — rest a breath, then ask again.",
          retryable: true,
        });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return sseResponse(stream);
}

/* the one plain re-ask a lane may spend when its streamed raw cannot
   be read — the same ceiling the hyperx lane has always kept */
export async function laneRetryOnce(
  create: (params: unknown) => Promise<ChatCompletion>,
  chatParams: unknown
): Promise<string> {
  try {
    const completion = await create(chatParams);
    return completion.choices[0]?.message?.content ?? "";
  } catch {
    return "";
  }
}

/** The wrapper lane — an ENTIRE route runs inside the stream's start,
    its authoritative JSON response scraped at the end and sent as the
    lane's `done`. The doors whose pipelines hold many steps and many
    returns (the loom above all) keep every law they ever had: the
    same code runs, only the answer's journey changes. */
export function routeSseLane(
  impl: () => Promise<NextResponse>,
  logTag: string,
  quietWord: string
): NextResponse {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        } catch {
          /* the reader closed the door mid-stream */
        }
      };
      try {
        const res = await impl();
        const payload = (await res.json().catch(() => null)) as Record<
          string,
          unknown
        > | null;
        if (payload) {
          send({ done: payload, status: res.status });
        } else {
          send({ error: quietWord, retryable: true });
        }
      } catch (err) {
        console.error(`[${logTag}] stream lane failed:`, err);
        send({ error: quietWord, retryable: true });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return sseResponse(stream);
}
