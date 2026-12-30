/* A SHORT ANSWER, READ AS IT IS WRITTEN (founder, 2026-12-30: "fix why my branches are not working") — a whole-answer call asks one voice
   and waits in the dark; on the free voices it ran out of time every time. The stream asks both and hears whichever speaks first, exactly
   like the Mirror's own answers. Here its words are gathered into one text. No provider is named here: tested alone. */

type Chat<P> = {
  create(params: P): Promise<{ choices?: { message?: { content?: string | null } }[] }>;
  createStream?(params: P): Promise<Response>;
};

/** the written words; at the deadline, whatever has been written so far (empty when nothing was). A refusal is thrown. */
export async function quickWords<P>(chat: Chat<P>, params: P, ms: number): Promise<string> {
  let text = "";
  let late = false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const read = async () => {
    if (!chat.createStream) {
      text = (await chat.create(params)).choices?.[0]?.message?.content ?? "";
      return;
    }
    const res = await chat.createStream(params);
    if (!res.body) return;
    reader = res.body.getReader();
    if (late) return void reader.cancel().catch(() => undefined);
    const dec = new TextDecoder();
    let carry = "";
    const take = (line: string) => {
      const data = line.trim();
      if (!data.startsWith("data:")) return;
      try {
        const word = (JSON.parse(data.slice(5)) as { choices?: { delta?: { content?: unknown } }[] }).choices?.[0]?.delta?.content;
        if (typeof word === "string") text += word;
      } catch {
        /* [DONE] or a line that is not JSON */
      }
    };
    for (;;) {
      const { done, value } = await reader.read();
      const lines = (carry + (done ? dec.decode() : dec.decode(value, { stream: true }))).split("\n");
      carry = done ? "" : (lines.pop() ?? "");
      lines.forEach(take);
      if (done) return;
    }
  };
  let bell: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>((resolve) => {
    bell = setTimeout(() => {
      late = true;
      void reader?.cancel().catch(() => undefined);
      resolve();
    }, ms);
  });
  try {
    await Promise.race([read(), deadline]);
  } finally {
    clearTimeout(bell);
  }
  return text;
}
