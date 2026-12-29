import { usageFromSseLine, type ParsedUsage } from "../usage-parse.ts";

/** Reads a written answer as it flows and says, once, how it ended: the usage the provider reported (null when it did not) and the words
    that passed. The bytes are not touched. A visitor who leaves in the middle ends it too. */
export function weighStream(body: ReadableStream<Uint8Array>, onEnd: (e: { usage: ParsedUsage | null; text: string; whole: boolean }) => void): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let carry = "";
  let text = "";
  let usage: ParsedUsage | null = null;
  let ended = false;
  const end = (whole: boolean) => {
    if (ended) return;
    ended = true;
    onEnd({ usage, text, whole });
  };
  const line = (l: string) => {
    usage = usageFromSseLine(l) ?? usage;
    const t = l.trim();
    if (!t.startsWith("data:") || t === "data: [DONE]") return;
    try {
      const d = (JSON.parse(t.slice(5)) as { choices?: { delta?: { content?: string; reasoning_content?: string } }[] }).choices?.[0]?.delta;
      text += (d?.reasoning_content ?? "") + (d?.content ?? "");
    } catch {
      /* not a piece of the answer */
    }
  };
  return new ReadableStream<Uint8Array>({
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          if (carry) line(carry);
          end(true);
          c.close();
          return;
        }
        const lines = (carry + dec.decode(value, { stream: true })).split("\n");
        carry = lines.pop() ?? "";
        lines.forEach(line);
        c.enqueue(value);
      } catch (err) {
        end(false);
        c.error(err);
      }
    },
    cancel(reason) {
      end(false);
      return reader.cancel(reason);
    },
  });
}
