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

/** asks `first`, and `second` too when no word has come within `headStart` ms. If neither speaks, the first one's own answer is returned. */
export async function firstWord(first: string, second: string, ask: (name: string, stop: AbortSignal) => Promise<Response>, headStart: number): Promise<{ res: Response; name: string }> {
  let winner: string | null = null;
  /* the one that is not heard is hung up on at once, even while it is still silent: the free voices have few places, and it would keep one */
  const line = new Map([first, second].map((n) => [n, new AbortController()]));
  const lane = async (name: string): Promise<Lane> => {
    const got = await untilFirstWord(await ask(name, line.get(name)!.signal), name, () => winner !== null && winner !== name);
    if (winner !== null && winner !== name) {
      await got.res.body?.cancel().catch(() => undefined);
      throw new Error("not needed");
    }
    if (got.word) {
      winner = name;
      for (const [n, l] of line) if (n !== name) l.abort();
    }
    return got;
  };
  const silent = (l: Lane): Lane => {
    if (!l.word) throw l;
    return l;
  };
  const a = lane(first).then(silent);
  const b = (async () => {
    let bell: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([new Promise<void>((r) => (bell = setTimeout(r, headStart))), a.then(() => undefined, () => undefined)]);
    clearTimeout(bell);
    if (winner !== null) throw new Error("not needed");
    return silent(await lane(second));
  })();
  try {
    const won = await Promise.any([a, b]);
    return { res: won.res, name: won.name };
  } catch (err) {
    /* nobody spoke: the first one's refusal tells the rest of the house what to do next */
    const why = (err as AggregateError).errors ?? [];
    const lanes = why.filter((w): w is Lane => !!w && typeof w === "object" && "res" in w);
    const kept = lanes.find((l) => l.name === first) ?? lanes[0];
    for (const l of lanes) if (l !== kept) await l.res.body?.cancel().catch(() => undefined);
    if (kept) return { res: kept.res, name: kept.name };
    throw why[0] ?? err;
  }
}
