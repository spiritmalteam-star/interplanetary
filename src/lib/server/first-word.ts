/* THE FIRST WORD WINS (founder, 2026-12-29: "make them both faster") — the free voices of the Z.ai sky are sometimes slow to begin (seen
   live: from one second to more than a minute). When the first has not said a word within the head start, or refuses, the second is asked
   the same thing, and whichever speaks first is the only one heard. Pure streams, no provider named here: tested alone. */

/** does this stretch of a server-sent stream hold a written word? */
export function holdsWord(sse: string): boolean {
  return /"content"\s*:\s*"(?!")/.test(sse);
}

type Lane = { res: Response; name: string; word: boolean };

/** reads until the first word, then gives the whole stream back, nothing lost. A stream that ends without one is given back too. */
async function untilFirstWord(res: Response, name: string, gone: () => boolean): Promise<Lane> {
  if (!res.ok || !res.body) return { res, name, word: false };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  const held: Uint8Array[] = [];
  let seen = "";
  let ended = false;
  while (!gone()) {
    const { done, value } = await reader.read();
    if (done) {
      ended = true;
      break;
    }
    held.push(value);
    seen = (seen + dec.decode(value, { stream: true })).slice(-4000);
    if (holdsWord(seen)) break;
  }
  if (gone()) {
    await reader.cancel().catch(() => undefined);
    throw new Error("not needed");
  }
  const body = new ReadableStream<Uint8Array>({
    async pull(c) {
      const h = held.shift();
      if (h) return c.enqueue(h);
      if (ended) return c.close();
      try {
        const { done, value } = await reader.read();
        if (done) c.close();
        else c.enqueue(value);
      } catch (err) {
        c.error(err);
      }
    },
    cancel: (why) => reader.cancel(why),
  });
  return { res: new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }), name, word: holdsWord(seen) };
}

/** when the next lane is opened, counted in head starts from the beginning: seen live, a request stayed silent for 36 s while a fresh one
    to the same voice spoke in 2.5 s, so a silent voice is asked again. The free voices have very few places (two questions were refused at
    21:02 on 29 Dec while one answer was being written), so the new request REPLACES the silent one: never two places for one voice. */
const AGAIN = [1, 8, 16, 28];

/** asks `first`; while no word has come, `second` after `headStart` ms and then each of them again in turn. The first to speak is heard, the
    others are hung up on at once, also while they are still silent. When every open lane has refused, nobody waits: the first one's own answer is returned. */
export async function firstWord(first: string, second: string, ask: (name: string, stop: AbortSignal) => Promise<Response>, headStart: number): Promise<{ res: Response; name: string }> {
  return new Promise((yes, no) => {
    const began = Date.now();
    const refused: Lane[] = [];
    const errors: { name: string; err: unknown }[] = [];
    let settled = false;
    let open = 0;
    let asked = 0;
    let bell: ReturnType<typeof setTimeout> | undefined;
    const lines = new Map<string, AbortController>();
    const drop = (l: Lane) => void l.res.body?.cancel().catch(() => undefined);

    const giveUp = () => {
      settled = true;
      clearTimeout(bell);
      const kept = refused.find((l) => l.name === first) ?? refused[0];
      for (const l of refused) if (l !== kept) drop(l);
      if (kept) yes({ res: kept.res, name: kept.name });
      else no(errors[0]?.err ?? new Error("no voice answered"));
    };
    const next = () => {
      clearTimeout(bell);
      if (settled || asked > AGAIN.length) return;
      bell = setTimeout(() => lane(asked % 2 ? second : first), Math.max(0, began + AGAIN[asked - 1] * headStart - Date.now()));
    };
    const failed = () => {
      open--;
      if (settled || open > 0) return;
      /* both have said no: the house's own patience takes over. Only one has: the other is asked at once. */
      if (asked >= 2) giveUp();
      else lane(second);
    };
    const lane = (name: string) => {
      if (settled) return;
      lines.get(name)?.abort();
      const line = new AbortController();
      lines.set(name, line);
      open++;
      asked++;
      next();
      void (async () => {
        try {
          const got = await untilFirstWord(await ask(name, line.signal), name, () => settled || line.signal.aborted);
          if (settled) return drop(got);
          if (!got.word) {
            refused.push(got);
            return failed();
          }
          settled = true;
          clearTimeout(bell);
          for (const l of lines.values()) if (l !== line) l.abort();
          refused.forEach(drop);
          yes({ res: got.res, name });
        } catch (err) {
          /* replaced by a fresh request to the same voice: not a refusal */
          if (line.signal.aborted) return void open--;
          errors.push({ name, err });
          failed();
        }
      })();
    };
    lane(first);
  });
}
