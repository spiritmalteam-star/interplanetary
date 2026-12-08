/* ================================================================== */
/*  THE REVEAL TRACKERS — streaming a JSON completion field by field.  */
/*                                                                     */
/*  Every structured door of the house (the akashic parchment, the     */
/*  manifesting blueprint, the forge's conception, the loom's pages)   */
/*  asks its sky for STRICT JSON — and a strict JSON answer was once   */
/*  a waiting room: the visitor saw a spinner until the last word      */
/*  had landed. The trackers read the raw JSON AS IT IS WRITTEN and    */
/*  lift the living prose out breath by breath: the long fields (a     */
/*  record, a visualization, an essence) stream their decoded text     */
/*  while the model is still writing; the short fields (a title, an    */
/*  era, a seal) are announced once, the moment their value closes;    */
/*  the string arrays (three micro-actions) ride home in one breath.   */
/*                                                                     */
/*  Pure reading only — the authoritative parse still happens at the   */
/*  stream's end by each route's own extractor, and the final payload  */
/*  travels in the lane's `done` event exactly as the one-breath body  */
/*  always was. Nothing is painted that is not truly arriving.         */
/* ================================================================== */

export type FieldStreamEvent =
  | { f: string; t: string }
  | { meta: Record<string, string> }
  | { list: { field: string; items: string[] } };

/** The decoded-so-far text of a JSON string value for `field`, plus
    whether the value's closing quote has arrived. Escapes are folded
    (an incomplete \uXXXX waits for its next breath). */
export function jsonStringValueSoFar(
  raw: string,
  field: string
): { text: string; closed: boolean } {
  const keyToken = `"${field}"`;
  const keyAt = raw.indexOf(keyToken);
  if (keyAt === -1) return { text: "", closed: false };
  const colon = raw.indexOf(":", keyAt + keyToken.length);
  if (colon === -1) return { text: "", closed: false };
  /* only a true KEY matches — whatever sits between the token and its
     colon must be bare spacing, and the token itself must not be a
     mention inside another value (a value's inner quotes are always
     escaped in JSON, so a bare `"field"` before a colon is a key) */
  if (raw.slice(keyAt + keyToken.length, colon).trim().length > 0)
    return { text: "", closed: false };
  const openQuote = raw.indexOf('"', colon + 1);
  if (openQuote === -1) return { text: "", closed: false };
  let out = "";
  let k = openQuote + 1;
  while (k < raw.length) {
    const ch = raw[k];
    if (ch === "\\") {
      const esc = raw[k + 1];
      if (esc === "u") {
        const hex = raw.slice(k + 2, k + 6);
        if (hex.length < 4) return { text: out, closed: false };
        const code = parseInt(hex, 16);
        /* a surrogate pair folds whole — a high surrogate waits for
           its low half so the client never paints a broken mark */
        if (code >= 0xd800 && code <= 0xdbff) {
          if (raw[k + 6] === "\\" && raw[k + 7] === "u") {
            const hex2 = raw.slice(k + 8, k + 12);
            if (hex2.length < 4) return { text: out, closed: false };
            out += String.fromCharCode(code, parseInt(hex2, 16));
            k += 12;
            continue;
          }
          return { text: out, closed: false };
        }
        out += String.fromCharCode(code);
        k += 6;
        continue;
      }
      if (esc === undefined) return { text: out, closed: false };
      const pair: Record<string, string> = {
        '"': '"',
        "\\": "\\",
        "/": "/",
        n: "\n",
        t: "\t",
        r: "\r",
        b: "\b",
        f: "\f",
      };
      out += pair[esc] ?? esc;
      k += 2;
      continue;
    }
    if (ch === '"') return { text: out, closed: true };
    out += ch;
    k += 1;
  }
  return { text: out, closed: false };
}

/* one string item inside a closed JSON array — decoded with the same laws */
function arrayStringItems(arrayText: string): string[] {
  const items: string[] = [];
  let i = 0;
  while (i < arrayText.length) {
    while (i < arrayText.length && arrayText[i] !== '"') i += 1;
    if (i >= arrayText.length) break;
    let value = "";
    i += 1;
    let closed = false;
    while (i < arrayText.length) {
      const ch = arrayText[i];
      if (ch === "\\") {
        const esc = arrayText[i + 1];
        if (esc === "u" && i + 6 <= arrayText.length) {
          value += String.fromCharCode(parseInt(arrayText.slice(i + 2, i + 6), 16));
          i += 6;
          continue;
        }
        const pair: Record<string, string> = {
          '"': '"',
          "\\": "\\",
          "/": "/",
          n: "\n",
          t: "\t",
          r: "\r",
          b: "\b",
          f: "\f",
        };
        value += pair[esc] ?? esc ?? "";
        i += 2;
        continue;
      }
      if (ch === '"') {
        closed = true;
        i += 1;
        break;
      }
      value += ch;
      i += 1;
    }
    if (!closed) break;
    items.push(value);
  }
  return items;
}

/* the array's own text — from its opening bracket to the bracket that
   closes it, strings and escapes skipped so a "]" inside a value is
   never mistaken for the end */
function findArrayText(raw: string, field: string): string | null {
  const keyToken = `"${field}"`;
  const keyAt = raw.indexOf(keyToken);
  if (keyAt === -1) return null;
  const colon = raw.indexOf(":", keyAt + keyToken.length);
  if (colon === -1) return null;
  const open = raw.indexOf("[", colon + 1);
  if (open === -1) return null;
  let depth = 0;
  let k = open;
  while (k < raw.length) {
    const ch = raw[k];
    if (ch === '"') {
      k += 1;
      while (k < raw.length) {
        const c = raw[k];
        if (c === "\\") {
          k += 2;
          continue;
        }
        if (c === '"') break;
        k += 1;
      }
      k += 1;
      continue;
    }
    if (ch === "[") depth += 1;
    if (ch === "]") {
      depth -= 1;
      if (depth === 0) return raw.slice(open, k + 1);
    }
    k += 1;
  }
  return null;
}

/** The field-by-field reader for one structured completion. Long
    fields stream their decoded prose; short fields are announced once
    when their value closes; list fields ride home whole. */
export class JsonFieldTracker {
  private emitted = new Map<string, number>();
  private metaSent = new Set<string>();
  private listSent = new Set<string>();

  constructor(
    private opts: { long?: string[]; short?: string[]; lists?: string[] } = {}
  ) {}

  update(raw: string): FieldStreamEvent[] {
    const events: FieldStreamEvent[] = [];
    for (const field of this.opts.long ?? []) {
      const { text } = jsonStringValueSoFar(raw, field);
      const sent = this.emitted.get(field) ?? 0;
      if (text.length > sent) {
        events.push({ f: field, t: text.slice(sent) });
        this.emitted.set(field, text.length);
      }
    }
    const meta: Record<string, string> = {};
    let metaChanged = false;
    for (const field of this.opts.short ?? []) {
      if (this.metaSent.has(field)) continue;
      const { text, closed } = jsonStringValueSoFar(raw, field);
      if (closed) {
        meta[field] = text;
        this.metaSent.add(field);
        metaChanged = true;
      }
    }
    if (metaChanged) events.push({ meta });
    for (const field of this.opts.lists ?? []) {
      if (this.listSent.has(field)) continue;
      const arrayText = findArrayText(raw, field);
      if (arrayText !== null) {
        this.listSent.add(field);
        events.push({
          list: { field, items: arrayStringItems(arrayText.slice(1, -1)) },
        });
      }
    }
    return events;
  }
}

/* ------------------------------------------------------------------ */
/*  THE LOOM'S OWN TRACKER — the Book's pages are an ARRAY of objects, */
/*  each carrying a paragraphs array: the one shape the field reader   */
/*  cannot speak. This tracker watches every "paragraphs" block in the */
/*  raw JSON and streams each paragraph's words as they are written,   */
/*  numbered by block (page, in the order the loom opens them) and     */
/*  index (the paragraph's own place) so the reveal can lay the lines  */
/*  down exactly as the ink flows.                                     */
/* ------------------------------------------------------------------ */

export type ParagraphStreamEvent = { p: { b: number; i: number }; t: string };

interface ParaKey {
  open: number;
  emitted: number;
  closed: boolean;
}

interface ParaBlock {
  open: number;
  scan: number;
  inString: boolean;
  closed: boolean;
  paras: ParaKey[];
}

export class JsonParagraphTracker {
  private blocks: ParaBlock[] = [];
  private keyScan = 0;
  private tokenLen = '"paragraphs"'.length;

  /* a new brush has begun — the reveal forgets everything it painted */
  reset(): void {
    this.blocks = [];
    this.keyScan = 0;
  }

  update(raw: string): ParagraphStreamEvent[] {
    const events: ParagraphStreamEvent[] = [];

    /* discover new paragraph blocks — a true KEY is one whose bare
       token is preceded by a structural mark ({ or ,) and followed by
       a colon and its array's opening bracket. THE BREATH'S OWN LAW:
       the scan position only moves PAST a fully confirmed block (or a
       proven mention) — a token whose colon or bracket has not yet
       arrived waits for the next breath without losing its place. */
    while (true) {
      const found = raw.indexOf('"paragraphs"', this.keyScan);
      if (found === -1) break;
      const colon = raw.indexOf(":", found + this.tokenLen);
      if (colon === -1) break; /* the colon is still arriving — wait */
      if (raw.slice(found + this.tokenLen, colon).trim().length > 0) {
        /* a bare token before a non-colon mark — a mention inside a
           value; this occurrence is skipped for good */
        this.keyScan = found + this.tokenLen;
        continue;
      }
      const open = raw.indexOf("[", colon + 1);
      if (open === -1) break; /* the bracket is still arriving — wait */
      if (this.blocks.some((b) => b.open === open)) {
        this.keyScan = open + 1;
        continue;
      }
      this.blocks.push({
        open,
        scan: open + 1,
        inString: false,
        closed: false,
        paras: [],
      });
      this.keyScan = open + 1;
    }

    /* walk each open block forward: record new paragraph openings,
       keep the string-state across breaths, stop at the array's end */
    for (const block of this.blocks) {
      if (block.closed) continue;
      let k = block.scan;
      while (k < raw.length) {
        const ch = raw[k];
        if (block.inString) {
          if (ch === "\\") {
            k += 2;
            continue;
          }
          if (ch === '"') block.inString = false;
          k += 1;
          continue;
        }
        if (ch === '"') {
          block.paras.push({ open: k, emitted: 0, closed: false });
          block.inString = true;
          k += 1;
          continue;
        }
        if (ch === "]") {
          block.closed = true;
          break;
        }
        k += 1;
      }
      block.scan = Math.max(block.scan, k < raw.length ? k : raw.length);
    }

    /* decode every paragraph so far and emit the new breaths */
    for (let b = 0; b < this.blocks.length; b++) {
      const block = this.blocks[b];
      for (let i = 0; i < block.paras.length; i++) {
        const para = block.paras[i];
        if (para.closed) continue;
        let out = "";
        let k = para.open + 1;
        let closed = false;
        while (k < raw.length) {
          const ch = raw[k];
          if (ch === "\\") {
            const esc = raw[k + 1];
            if (esc === "u") {
              const hex = raw.slice(k + 2, k + 6);
              if (hex.length < 4) break;
              const code = parseInt(hex, 16);
              if (code >= 0xd800 && code <= 0xdbff) {
                if (raw[k + 6] === "\\" && raw[k + 7] === "u") {
                  const hex2 = raw.slice(k + 8, k + 12);
                  if (hex2.length < 4) break;
                  out += String.fromCharCode(code, parseInt(hex2, 16));
                  k += 12;
                  continue;
                }
                break;
              }
              out += String.fromCharCode(code);
              k += 6;
              continue;
            }
            if (esc === undefined) break;
            const pair: Record<string, string> = {
              '"': '"', "\\": "\\", "/": "/", n: "\n", t: "\t", r: "\r", b: "\b", f: "\f",
            };
            out += pair[esc] ?? esc;
            k += 2;
            continue;
          }
          if (ch === '"') {
            closed = true;
            break;
          }
          out += ch;
          k += 1;
        }
        if (closed) para.closed = true;
        if (out.length > para.emitted) {
          events.push({ p: { b, i }, t: out.slice(para.emitted) });
          para.emitted = out.length;
        }
      }
    }
    return events;
  }
}
